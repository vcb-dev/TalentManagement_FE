import { MAX_INDENT } from './extensions'

/**
 * Mở file .docx thành nội dung soạn thảo được (dùng mammoth). Mammoth chỉ giữ cấu trúc (tiêu đề,
 * đậm/nghiêng, danh sách, bảng, ảnh), bỏ căn lề / thụt lề / cỡ chữ / phông → trước khi chuyển,
 * gắn "dấu" chữ vào đầu đoạn và hai đầu đoạn chạy chữ, chuyển xong đổi dấu thành style.
 * Phần không giữ được (màu chữ, header/footer, khung, cột): người dùng chỉnh lại trên trình soạn thảo.
 */

const P_OPEN = '\u27E6p:'
/** Kiểu bảng giả đánh dấu bảng không viền trước khi đưa file cho mammoth (xem `markBorderlessTables`). */
export const BORDERLESS_TABLE_STYLE_ID = 'HrBorderlessTable'
/** Dấu "bảng không viền" — gắn vào đầu ô đầu tiên của bảng. */
const T_BORDERLESS = '\u27E6t:nb\u27E7'
const R_OPEN = '\u27E6r:'
const R_CLOSE = '\u27E6/r\u27E7'
const CLOSE = '\u27E7'

/** Màu tô sáng chuẩn của Word (`w:highlight`). */
const WORD_HIGHLIGHT: Record<string, string> = {
  yellow: '#ffff00',
  green: '#00ff00',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  blue: '#0000ff',
  red: '#ff0000',
  darkBlue: '#000080',
  darkCyan: '#008080',
  darkGreen: '#008000',
  darkMagenta: '#800080',
  darkRed: '#800000',
  darkYellow: '#808000',
  darkGray: '#808080',
  lightGray: '#c0c0c0',
  black: '#000000',
}

type MammothElement = {
  type: string
  children?: MammothElement[]
  alignment?: string | null
  numbering?: unknown
  indent?: { start?: string | null; firstLine?: string | null; hanging?: string | null }
  font?: string | null
  fontSize?: number | null
  highlight?: string | null
  value?: string
  [key: string]: unknown
}

function textElement(value: string): MammothElement {
  return { type: 'text', value }
}

/** Đoạn chạy chữ "trơn" chỉ chứa dấu — đủ các trường bộ chuyển HTML của mammoth đọc. */
function markerRun(value: string): MammothElement {
  return {
    type: 'run',
    children: [textElement(value)],
    styleId: null,
    styleName: null,
    isBold: false,
    isUnderline: false,
    isItalic: false,
    isStrikethrough: false,
    isAllCaps: false,
    isSmallCaps: false,
    verticalAlignment: 'baseline',
    font: null,
    fontSize: null,
    highlight: null,
  }
}

function alignmentOf(value: string | null | undefined): string | null {
  switch (value) {
    case 'center':
      return 'center'
    case 'right':
    case 'end':
      return 'right'
    case 'both':
    case 'distribute':
    case 'justify':
      return 'justify'
    default:
      return null
  }
}

function twips(value: string | null | undefined): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function paragraphMarker(p: MammothElement): string | null {
  const parts: string[] = []
  const align = alignmentOf(p.alignment)
  if (align) parts.push(`a=${align}`)
  if (!p.numbering) {
    const level = Math.min(MAX_INDENT, Math.round(twips(p.indent?.start) / 720))
    if (level > 0) parts.push(`i=${level}`)
    if (twips(p.indent?.firstLine) >= 200) parts.push('f=1')
  }
  return parts.length ? `${P_OPEN}${parts.join(';')}${CLOSE}` : null
}

export function safeFont(font: string): string {
  return font.replace(/[^\p{L}\p{N} _-]/gu, '').trim()
}

function runMarker(run: MammothElement): string | null {
  const parts: string[] = []
  if (typeof run.fontSize === 'number' && run.fontSize > 0) parts.push(`s=${run.fontSize}`)
  const font = run.font ? safeFont(run.font) : ''
  if (font) parts.push(`f=${font}`)
  const bg = run.highlight ? WORD_HIGHLIGHT[run.highlight] : undefined
  if (bg) parts.push(`b=${bg}`)
  return parts.length ? `${R_OPEN}${parts.join(';')}${CLOSE}` : null
}

/** Thêm đoạn chạy chữ `marker` vào đầu đoạn văn đầu tiên bên trong `element`. */
function prependToFirstParagraph(element: MammothElement, marker: string): MammothElement {
  if (element.type === 'paragraph') {
    return { ...element, children: [markerRun(marker), ...(element.children ?? [])] }
  }
  const children = element.children ?? []
  const index = children.findIndex(function hasParagraph(c): boolean {
    return c.type === 'paragraph' || (c.children ?? []).some(hasParagraph)
  })
  if (index < 0) return element
  const next = [...children]
  next[index] = prependToFirstParagraph(children[index]!, marker)
  return { ...element, children: next }
}

/** `transformDocument` của mammoth: gắn dấu định dạng (không sửa cấu trúc tài liệu). */
export function markDocxFormatting(element: MammothElement): MammothElement {
  const children = element.children?.map(markDocxFormatting)
  if (element.type === 'table' && element.styleId === BORDERLESS_TABLE_STYLE_ID) {
    return prependToFirstParagraph({ ...element, children }, T_BORDERLESS)
  }
  if (element.type === 'paragraph') {
    const marker = paragraphMarker(element)
    return marker
      ? { ...element, children: [markerRun(marker), ...(children ?? [])] }
      : { ...element, children }
  }
  if (element.type === 'run') {
    const marker = runMarker(element)
    const hasText = children?.some((c) => c.type === 'text' && c.value)
    return marker && hasText
      ? { ...element, children: [textElement(marker), ...(children ?? []), textElement(R_CLOSE)] }
      : { ...element, children }
  }
  return children ? { ...element, children } : element
}

const RUN_MARKER_RE = /\u27E6r:([^\u27E7]*)\u27E7/g

function runStyle(spec: string): string {
  const styles: string[] = []
  for (const part of spec.split(';')) {
    const [key, value] = part.split('=')
    if (!value) continue
    if (key === 's' && Number(value) > 0) styles.push(`font-size: ${Number(value)}pt`)
    if (key === 'f') styles.push(`font-family: ${safeFont(value)}`)
    if (key === 'b' && /^#[0-9a-f]{6}$/i.test(value)) styles.push(`background-color: ${value}`)
  }
  return styles.join('; ')
}

const BLOCK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI'])

function applyParagraphSpec(block: HTMLElement, spec: string) {
  let target = block
  if (block.tagName === 'LI') {
    // TipTap đặt chữ của mục danh sách trong <p>: bọc phần chữ đầu mục để giữ căn lề.
    const p = block.ownerDocument.createElement('p')
    while (block.firstChild && !/^(UL|OL)$/.test((block.firstChild as Element).tagName ?? '')) {
      p.appendChild(block.firstChild)
    }
    block.insertBefore(p, block.firstChild)
    target = p
  }
  for (const part of spec.split(';')) {
    const [key, value] = part.split('=')
    if (key === 'a' && value) target.style.textAlign = value
    if (key === 'i' && Number(value) > 0) target.setAttribute('data-indent', String(Number(value)))
    if (key === 'f') target.setAttribute('data-first-line-indent', '')
  }
}

/** Đổi dấu thành style / data-* mà trình soạn thảo hiểu. */
export function applyDocxFormattingMarkers(html: string): string {
  // Dấu đoạn chạy chữ nằm gọn trong thẻ của chính đoạn đó → thay thẳng bằng <span> là hợp lệ.
  const withRuns = html
    .replace(RUN_MARKER_RE, (_m, spec: string) => {
      const style = runStyle(spec)
      return style ? `<span style="${style}">` : '<span>'
    })
    .split(R_CLOSE)
    .join('</span>')
  const doc = new DOMParser().parseFromString(`<body>${withRuns}</body>`, 'text/html')
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  const markers: Text[] = []
  const tableMarkers: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeValue?.includes(T_BORDERLESS)) tableMarkers.push(n as Text)
    if (n.nodeValue?.includes(P_OPEN)) markers.push(n as Text)
  }
  for (const text of tableMarkers) {
    text.nodeValue = (text.nodeValue ?? '').split(T_BORDERLESS).join('')
    text.parentElement?.closest('table')?.setAttribute('data-borderless', '')
  }
  for (const text of markers) {
    const value = text.nodeValue ?? ''
    const start = value.indexOf(P_OPEN)
    const end = value.indexOf(CLOSE, start)
    if (end < 0) continue
    const spec = value.slice(start + P_OPEN.length, end)
    text.nodeValue = value.slice(0, start) + value.slice(end + CLOSE.length)
    let block: HTMLElement | null = text.parentElement
    while (block && !BLOCK_TAGS.has(block.tagName)) block = block.parentElement
    if (block) applyParagraphSpec(block, spec)
  }
  return doc.body.innerHTML
}

export type MammothLike = {
  convertToHtml: (
    input: { arrayBuffer: ArrayBuffer } | { buffer: Uint8Array },
    options?: Record<string, unknown>
  ) => Promise<{ value: string; messages: Array<{ type: string; message: string }> }>
}

export const DOCX_IMPORT_STYLE_MAP = [
  'u => u',
  'strike => s',
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
]

/** Tách khỏi phần tải thư viện để test chạy được với mammoth bản Node. */
export async function convertDocxWith(
  mammoth: MammothLike,
  input: { arrayBuffer: ArrayBuffer } | { buffer: Uint8Array }
): Promise<string> {
  const result = await mammoth.convertToHtml(input, {
    styleMap: DOCX_IMPORT_STYLE_MAP,
    transformDocument: markDocxFormatting,
    ignoreEmptyParagraphs: false,
  })
  return applyDocxFormattingMarkers(result.value)
}

// ─── Bảng không viền ─────────────────────────────────────────────────────────
// Mammoth không đọc viền bảng → bảng "tên cơ quan | quốc hiệu" không viền hiện ra có viền.
// Trước khi chuyển: đọc XML của file Word, bảng nào không có nét viền nào thì gán kiểu bảng giả
// `BORDERLESS_TABLE_STYLE_ID`; mammoth giữ `styleId` của bảng nên `markDocxFormatting` nhận ra được.

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const TABLE_SIDES = ['top', 'left', 'start', 'bottom', 'right', 'end', 'insideH', 'insideV']
const NO_LINE = new Set(['nil', 'none'])

function wChild(parent: Element | null | undefined, name: string): Element | null {
  if (!parent) return null
  for (const child of Array.from(parent.children)) {
    if (child.namespaceURI === W_NS && child.localName === name) return child
  }
  return null
}

function wVal(el: Element | null): string | null {
  return el?.getAttributeNS(W_NS, 'val') ?? el?.getAttribute('w:val') ?? null
}

/** Ghi đè nét viền từng cạnh từ một `w:tblBorders` / `w:tcBorders`. */
function applyBorders(target: Map<string, boolean>, borders: Element | null) {
  if (!borders) return
  for (const side of TABLE_SIDES) {
    const el = wChild(borders, side)
    if (el) target.set(side, !NO_LINE.has(wVal(el) ?? 'single'))
  }
}

/**
 * Gán kiểu bảng giả cho các bảng không có nét viền nào (xét kiểu bảng + `basedOn`, viền của bảng,
 * viền riêng từng ô). Trả về XML mới, hoặc `null` nếu không có bảng nào cần đổi.
 */
export function markBorderlessTables(documentXml: string, stylesXml: string | null): string | null {
  const parser = new DOMParser()
  const doc = parser.parseFromString(documentXml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) return null
  const styleById = new Map<string, Element>()
  // Bảng không ghi kiểu thì Word dùng kiểu bảng mặc định của file (thường "Normal Table", không viền).
  let defaultTableStyleId: string | null = null
  if (stylesXml) {
    const styles = parser.parseFromString(stylesXml, 'application/xml')
    for (const style of Array.from(styles.getElementsByTagNameNS(W_NS, 'style'))) {
      const attr = (name: string) =>
        style.getAttributeNS(W_NS, name) ?? style.getAttribute(`w:${name}`)
      const id = attr('styleId')
      if (!id) continue
      styleById.set(id, style)
      if (attr('type') === 'table' && ['1', 'true', 'on'].includes(attr('default') ?? '')) {
        defaultTableStyleId = id
      }
    }
  }
  const styleBorders = (styleId: string | null, sides: Map<string, boolean>, depth = 0) => {
    const style = styleId ? styleById.get(styleId) : undefined
    if (!style || depth > 8) return
    styleBorders(wVal(wChild(style, 'basedOn')), sides, depth + 1)
    applyBorders(sides, wChild(wChild(style, 'tblPr'), 'tblBorders'))
  }

  let changed = false
  for (const tbl of Array.from(doc.getElementsByTagNameNS(W_NS, 'tbl'))) {
    let tblPr = wChild(tbl, 'tblPr')
    const sides = new Map<string, boolean>()
    styleBorders(wVal(wChild(tblPr, 'tblStyle')) ?? defaultTableStyleId, sides)
    applyBorders(sides, wChild(tblPr, 'tblBorders'))
    let visible = [...sides.values()].some(Boolean)
    // Ô có viền riêng (vd. đường kẻ dưới chỗ ký) → coi như bảng có viền.
    for (const tr of Array.from(tbl.children).filter((c) => c.localName === 'tr')) {
      for (const tc of Array.from(tr.children).filter((c) => c.localName === 'tc')) {
        const cellSides = new Map<string, boolean>()
        applyBorders(cellSides, wChild(wChild(tc, 'tcPr'), 'tcBorders'))
        if ([...cellSides.values()].some(Boolean)) visible = true
      }
    }
    if (visible) continue
    if (!tblPr) {
      tblPr = doc.createElementNS(W_NS, 'w:tblPr')
      tbl.insertBefore(tblPr, tbl.firstChild)
    }
    let tblStyle = wChild(tblPr, 'tblStyle')
    if (!tblStyle) {
      tblStyle = doc.createElementNS(W_NS, 'w:tblStyle')
      tblPr.insertBefore(tblStyle, tblPr.firstChild)
    }
    tblStyle.setAttributeNS(W_NS, 'w:val', BORDERLESS_TABLE_STYLE_ID)
    changed = true
  }
  return changed ? new XMLSerializer().serializeToString(doc) : null
}

/** Gắn dấu bảng không viền vào file Word trước khi đưa cho mammoth; lỗi thì giữ nguyên file. */
export async function prepareDocxForImport(data: ArrayBuffer): Promise<ArrayBuffer> {
  try {
    const { default: JSZip } = await import('jszip')
    const zip = await JSZip.loadAsync(data)
    const documentFile = zip.file('word/document.xml')
    if (!documentFile) return data
    const stylesFile = zip.file('word/styles.xml')
    const marked = markBorderlessTables(
      await documentFile.async('string'),
      stylesFile ? await stylesFile.async('string') : null
    )
    if (!marked) return data
    zip.file('word/document.xml', marked)
    return await zip.generateAsync({ type: 'arraybuffer' })
  } catch {
    return data
  }
}

/** Trình duyệt: tải mammoth khi cần (thư viện nặng, không nằm trong bundle chính). */
export async function docxToEditorHtml(data: ArrayBuffer): Promise<string> {
  const [mod, prepared] = await Promise.all([
    import('mammoth') as Promise<unknown>,
    prepareDocxForImport(data),
  ])
  const loaded = mod as MammothLike & { default?: MammothLike }
  const mammoth = loaded.default ?? loaded
  return convertDocxWith(mammoth, { arrayBuffer: prepared })
}
