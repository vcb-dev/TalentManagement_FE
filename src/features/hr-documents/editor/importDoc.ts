import {
  parseMsDoc,
  type CharState,
  type InlineNode,
  type MsDocBlock,
  type MsDocParseResult,
  type ParagraphBlock,
  type TableBlock,
  type TableCellBlock,
} from '@file-viewer/doc'
import { createDocListNumbering, readDocListTable } from './docListMarkers'
import { DOCUMENT_PAGE } from './documentPage'
import { MAX_INDENT } from './extensions'
import { safeFont } from './importDocx'

/**
 * Mở file .doc đời cũ (Word 97–2003, dạng nhị phân) thành nội dung soạn thảo được — cùng dạng HTML với
 * `importDocx`. `@file-viewer/doc` đọc file ngay trên trình duyệt; ở đây chỉ dùng phần đọc, HTML tự
 * dựng theo đúng những gì trình soạn thảo lưu được (chữ luôn được escape).
 */

const TWIPS_PER_PX = 15
/** 1 bậc thụt lề = 1,27 cm. */
const TWIPS_PER_INDENT = 720
const CM_TO_PX = 96 / 2.54
const PAGE_CONTENT_PX = Math.floor(
  (DOCUMENT_PAGE.widthCm - DOCUMENT_PAGE.marginLeftCm - DOCUMENT_PAGE.marginRightCm) * CM_TO_PX
)
/** Hai mép ô lệch nhau dưới mức này (≈ 0,5 mm) coi như cùng một cột. */
const COLUMN_TOLERANCE_TWIPS = 30

/** Bảng màu 16 màu của Word 97 (`ico`). */
const WORD_COLORS: Record<number, string> = {
  1: '#000000',
  2: '#0000ff',
  3: '#00ffff',
  4: '#00ff00',
  5: '#ff00ff',
  6: '#ff0000',
  7: '#ffff00',
  8: '#ffffff',
  9: '#000080',
  10: '#008080',
  11: '#008000',
  12: '#800080',
  13: '#800000',
  14: '#808000',
  15: '#808080',
  16: '#c0c0c0',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

/** Vị trí đang ghi trong đoạn: đầu dòng / ngay sau dấu cách thì dấu cách kế tiếp sẽ bị trình duyệt nuốt. */
type LineState = { afterSpace: boolean }

/** Dấu cách liền nhau và tab (hay dùng để dóng cột) không bị trình duyệt gộp làm một. */
function preserveSpaces(text: string, line: LineState): string {
  const out = text.replace(/\t/g, '    ').replace(/ +/g, (run, offset: number) => {
    const swallowed = offset === 0 && line.afterSpace
    return '\u00a0'.repeat(run.length - (swallowed ? 0 : 1)) + (swallowed ? '' : ' ')
  })
  line.afterSpace = out.endsWith(' ')
  return out
}

function hexColor(bytes: ArrayLike<number>): string {
  return `#${[bytes[0], bytes[1], bytes[2]].map((v) => (v ?? 0).toString(16).padStart(2, '0')).join('')}`
}

/** Màu 24-bit (`sprmCCv` 0x6870) thắng màu trong bảng 16 màu; màu tự động / đen → `null`. */
function textColor(style: CharState): string | null {
  const raw = style['sprm_6870']
  const color =
    raw instanceof Uint8Array && raw.length >= 4
      ? raw[3] === 0
        ? hexColor(raw)
        : null
      : (WORD_COLORS[style.colorIndex ?? 0] ?? null)
  return color === '#000000' ? null : color
}

function runCss(style: CharState): string {
  const css: string[] = []
  if (style.fontSizeHalfPoints) css.push(`font-size: ${style.fontSizeHalfPoints / 2}pt`)
  const font = style.fontFamily ? safeFont(style.fontFamily) : ''
  if (font) css.push(`font-family: ${font}`)
  const color = textColor(style)
  if (color) css.push(`color: ${color}`)
  const highlight = typeof style.highlight === 'number' ? style.highlight : style.highlight?.index
  if (highlight && WORD_COLORS[highlight]) {
    css.push(`background-color: ${WORD_COLORS[highlight]}`)
  }
  return css.join('; ')
}

function renderText(text: string, style: CharState, line: LineState, href?: string): string {
  if (!text) return ''
  const shown = style.caps ? text.toLocaleUpperCase('vi') : text
  let html = escapeHtml(preserveSpaces(shown, line))
  if (style.underline) html = `<u>${html}</u>`
  if (style.strike || style.doubleStrike) html = `<s>${html}</s>`
  if (style.italic) html = `<em>${html}</em>`
  if (style.bold) html = `<strong>${html}</strong>`
  const css = runCss(style)
  if (css) html = `<span style="${css}">${html}</span>`
  return href && /^(https?:|mailto:)/i.test(href)
    ? `<a href="${escapeHtml(href)}">${html}</a>`
    : html
}

function renderInline(node: InlineNode, line: LineState): string {
  // Bản đã duyệt: bỏ chữ người sửa đã gạch đi (Track Changes).
  if (node.style?.revisionDeleted) return ''
  switch (node.type) {
    case 'text':
      return renderText(node.text, node.style, line, node.href)
    case 'lineBreak':
      line.afterSpace = true
      return '<br>'
    case 'image': {
      line.afterSpace = false
      const src = node.asset.dataUrl
      if (node.asset.displayable === false || !/^data:image\//i.test(src)) {
        return '[Hình không hiển thị được]'
      }
      const width = Math.round((node.asset.meta?.displayWidthTwips ?? 0) / TWIPS_PER_PX)
      const height = Math.round((node.asset.meta?.displayHeightTwips ?? 0) / TWIPS_PER_PX)
      const size = width > 0 && height > 0 ? ` width="${width}" height="${height}"` : ''
      return `<img src="${escapeHtml(src)}"${size}>`
    }
    case 'attachment':
      return escapeHtml(`[Tệp đính kèm: ${node.asset.name}]`)
    default:
      return ''
  }
}

const ALIGNMENTS: Record<number, string> = { 1: 'center', 2: 'right', 3: 'justify', 4: 'justify' }

function paragraphAttributes(p: ParagraphBlock): string {
  const { alignment, leftIndent, firstLineIndent, lineSpacing, lineSpacingRule } = p.paraState
  const attrs: string[] = []
  const align = ALIGNMENTS[alignment]
  if (align) attrs.push(`style="text-align: ${align}"`)
  // Dòng đầu treo ra ngoài (kiểu danh sách): lấy mép dòng đầu để các mục thẳng hàng như trong Word.
  const left = leftIndent + Math.min(0, firstLineIndent)
  const indent = Math.max(0, Math.min(MAX_INDENT, Math.round(left / TWIPS_PER_INDENT)))
  if (indent) attrs.push(`data-indent="${indent}"`)
  if (firstLineIndent >= 200) attrs.push('data-first-line-indent')
  if (lineSpacing > 0 && lineSpacingRule !== 'exact' && lineSpacingRule !== 'atLeast') {
    const multiple = Math.round((lineSpacing / 240) * 100) / 100
    if (multiple !== DOCUMENT_PAGE.lineHeight) attrs.push(`data-line-height="${multiple}"`)
  }
  return attrs.map((a) => ` ${a}`).join('')
}

type Numbering = ReturnType<typeof createDocListNumbering>

/** Ký hiệu danh sách theo kiểu chữ của đoạn; chỉ đậm / nghiêng khi cả đoạn đậm / nghiêng. */
function renderMarker(p: ParagraphBlock, marker: string, line: LineState): string {
  if (!marker) return ''
  const texts = p.inlines.filter((n) => n.type === 'text' && n.text.trim())
  const first = texts[0]?.style
  if (!first) return escapeHtml(marker)
  const style: CharState = {
    ...first,
    bold: texts.every((n) => n.style?.bold),
    italic: texts.every((n) => n.style?.italic),
    underline: 0,
    strike: false,
    doubleStrike: false,
    highlight: undefined,
  }
  return renderText(marker, style, line)
}

const PAGE_BREAK = '<div data-page-break></div>'

function renderParagraph(p: ParagraphBlock, numbering: Numbering): string {
  const attrs = paragraphAttributes(p)
  const line: LineState = { afterSpace: true }
  const marker = renderMarker(p, numbering(p.paraState.listId, p.paraState.listLevel), line)
  // Ngắt trang nằm giữa đoạn → tách thành hai đoạn, dấu ngắt trang đứng riêng.
  const parts: string[] = [marker]
  for (const node of p.inlines) {
    if (node.type === 'pageBreak') {
      parts.push('')
      line.afterSpace = true
    } else {
      parts[parts.length - 1] += renderInline(node, line)
    }
  }
  const html = parts
    .map((part, i) => (part || i === 0 ? `<p${attrs}>${part}</p>` : ''))
    .join(PAGE_BREAK)
  return p.paraState.pageBreakBefore ? PAGE_BREAK + html : html
}

/** Các mép cột của cả bảng (twip) — các hàng có thể chia cột khác nhau. */
function columnEdges(table: TableBlock): number[] {
  const all = table.rows
    .flatMap((row) => row.cells.flatMap((c) => [c.meta?.leftBoundary, c.meta?.rightBoundary]))
    .filter((v): v is number => typeof v === 'number')
    .sort((a, b) => a - b)
  return all.filter((v, i) => i === 0 || v - all[i - 1]! > COLUMN_TOLERANCE_TWIPS)
}

function edgeIndex(edges: number[], value: number): number {
  let best = 0
  edges.forEach((edge, i) => {
    if (Math.abs(edge - value) < Math.abs(edges[best]! - value)) best = i
  })
  return best
}

function hasVisibleBorder(cell: TableCellBlock): boolean {
  return Object.values(cell.meta?.borders ?? {}).some((b) => b && !b.nil && Boolean(b.borderType))
}

function renderTable(table: TableBlock, numbering: Numbering): string {
  const edges = columnEdges(table)
  const widths = edges.slice(1).map((edge, i) => (edge - edges[i]!) / TWIPS_PER_PX)
  const total = widths.reduce((sum, w) => sum + w, 0)
  const scale = total > PAGE_CONTENT_PX ? PAGE_CONTENT_PX / total : 1
  const cells = table.rows.flatMap((row) => row.cells.filter((c) => !c.hidden))
  const rows = table.rows.map((row) => {
    let column = 0
    const html = row.cells.map((cell, i) => {
      const { leftBoundary, rightBoundary } = cell.meta ?? {}
      let span = cell.colspan ?? 1
      let widthAttr = ''
      if (leftBoundary != null && rightBoundary != null) {
        const isLast = row.cells.slice(i + 1).every((c) => c.meta?.merge === 1)
        const start = i === 0 ? 0 : edgeIndex(edges, leftBoundary)
        const end = isLast ? edges.length - 1 : edgeIndex(edges, rightBoundary)
        span = Math.max(1, end - Math.max(start, column))
        const own = widths.slice(end - span, end).map((w) => Math.max(1, Math.round(w * scale)))
        if (own.length === span) widthAttr = ` colwidth="${own.join(',')}"`
        if (cell.meta?.merge !== 1) column = end
      }
      if (cell.hidden) return ''
      const spans =
        (span > 1 ? ` colspan="${span}"` : '') +
        ((cell.rowspan ?? 1) > 1 ? ` rowspan="${cell.rowspan}"` : '')
      const content = renderBlocks(cell.blocks ?? cell.paragraphs, numbering)
      return `<td${spans}${widthAttr}>${content || '<p></p>'}</td>`
    })
    return `<tr>${html.join('')}</tr>`
  })
  const borderless = cells.some(hasVisibleBorder) ? '' : ' data-borderless'
  return `<table${borderless}><tbody>${rows.join('')}</tbody></table>`
}

function renderBlocks(blocks: MsDocBlock[], numbering: Numbering): string {
  return blocks
    .map((block) => {
      if (block.type === 'paragraph') return renderParagraph(block, numbering)
      if (block.type === 'table') return renderTable(block, numbering)
      return block.items.map((i) => `<p>${escapeHtml(`[Tệp đính kèm: ${i.name}]`)}</p>`).join('')
    })
    .join('')
}

export function msDocToEditorHtml(parsed: MsDocParseResult, numbering: Numbering): string {
  return renderBlocks(parsed.blocks, numbering)
}

export function docToEditorHtml(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data)
  return msDocToEditorHtml(parseMsDoc(bytes), createDocListNumbering(readDocListTable(bytes)))
}
