import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
  type IBorderOptions,
  type ParagraphChild,
} from 'docx'
import type { JSONContent } from '@tiptap/react'
import { DOCUMENT_PAGE } from './documentPage'
import { INDENT_STEP_CM } from './extensions'

/** 1 cm = 567 twip; 1 pt = 20 twip; cỡ chữ docx tính theo nửa pt. */
const TWIP_PER_CM = 567
const TWIP_PER_PT = 20
const INDENT_TWIP = Math.round(INDENT_STEP_CM * TWIP_PER_CM)
const CONTENT_WIDTH_TWIP = Math.round(
  (DOCUMENT_PAGE.widthCm - DOCUMENT_PAGE.marginLeftCm - DOCUMENT_PAGE.marginRightCm) * TWIP_PER_CM
)
const CONTENT_WIDTH_PX = Math.round(CONTENT_WIDTH_TWIP / 15)

const BULLETS = 'hr-bullets'
const ORDERED = 'hr-ordered'

// ─── Chuẩn hoá giá trị từ HTML ───────────────────────────────────────────────

/** `#f00` / `#ff0000` / `rgb(255, 0, 0)` → `FF0000`; giá trị khác → undefined. */
export function toDocxColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const v = value.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)?.[1]
  if (hex) {
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((c) => c + c)
            .join('')
        : hex
    return full.toUpperCase()
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v)
  if (rgb) {
    return rgb
      .slice(1, 4)
      .map((n) =>
        Math.max(0, Math.min(255, Number(n)))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()
  }
  return undefined
}

/** `14pt` / `16px` → nửa pt cho docx. */
export function toDocxHalfPoints(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined
  const m = /^([\d.]+)\s*(pt|px)$/i.exec(value.trim())
  if (!m) return undefined
  const [, amount = '', unit = ''] = m
  const pt = unit.toLowerCase() === 'px' ? Number(amount) * 0.75 : Number(amount)
  return Number.isFinite(pt) && pt > 0 ? Math.round(pt * 2) : undefined
}

function firstFont(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  return (value.split(',')[0] ?? '').replace(/["']/g, '').trim() || undefined
}

const ALIGNMENT: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
}

function lineSpacing(lineHeight: unknown): number {
  const n = Number(lineHeight)
  const multiple = Number.isFinite(n) && n > 0 ? n : DOCUMENT_PAGE.lineHeight
  return Math.round(multiple * 240)
}

// ─── Ảnh ─────────────────────────────────────────────────────────────────────

type DocxImageType = 'png' | 'jpg' | 'gif' | 'bmp'

/** `data:image/png;base64,…` → bytes + loại ảnh docx; ảnh ngoài / webp trả null (đã đổi sang PNG ở bước chuẩn bị). */
export function decodeDataUrlImage(src: unknown): { type: DocxImageType; data: Uint8Array } | null {
  if (typeof src !== 'string') return null
  const m = /^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i.exec(src)
  if (!m) return null
  const [, rawType = '', base64 = ''] = m
  const lower = rawType.toLowerCase()
  const type = (lower.startsWith('jp') ? 'jpg' : lower) as DocxImageType
  const binary = atob(base64)
  const data = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i)
  return { type, data }
}

function imageRun(node: JSONContent): ImageRun | null {
  const decoded = decodeDataUrlImage(node.attrs?.src)
  if (!decoded) return null
  let width = Number(node.attrs?.width) || 0
  let height = Number(node.attrs?.height) || 0
  if (!width || !height) {
    width = width || 300
    height = height || Math.round(width * 0.75)
  }
  if (width > CONTENT_WIDTH_PX) {
    height = Math.round((height * CONTENT_WIDTH_PX) / width)
    width = CONTENT_WIDTH_PX
  }
  return new ImageRun({ type: decoded.type, data: decoded.data, transformation: { width, height } })
}

// ─── Chữ ─────────────────────────────────────────────────────────────────────

type RunStyle = {
  bold?: boolean
  italics?: boolean
  underline?: Record<string, never>
  strike?: boolean
  color?: string
  font?: string
  size?: number
  shading?: { type: (typeof ShadingType)[keyof typeof ShadingType]; color: string; fill: string }
}

function runStyle(marks: JSONContent['marks']): { style: RunStyle; href?: string } {
  const style: RunStyle = {}
  let href: string | undefined
  for (const mark of marks ?? []) {
    switch (mark.type) {
      case 'bold':
        style.bold = true
        break
      case 'italic':
        style.italics = true
        break
      case 'underline':
        style.underline = {}
        break
      case 'strike':
        style.strike = true
        break
      case 'link':
        href = typeof mark.attrs?.href === 'string' ? mark.attrs.href : undefined
        break
      case 'textStyle': {
        const color = toDocxColor(mark.attrs?.color)
        const fill = toDocxColor(mark.attrs?.backgroundColor)
        const font = firstFont(mark.attrs?.fontFamily)
        const size = toDocxHalfPoints(mark.attrs?.fontSize)
        if (color) style.color = color
        if (fill) style.shading = { type: ShadingType.CLEAR, color: 'auto', fill }
        if (font) style.font = font
        if (size) style.size = size
        break
      }
    }
  }
  return { style, href }
}

function inlineChildren(nodes: JSONContent[] | undefined, base: RunStyle = {}): ParagraphChild[] {
  const out: ParagraphChild[] = []
  for (const node of nodes ?? []) {
    if (node.type === 'text' && node.text) {
      const { style, href } = runStyle(node.marks)
      const merged = { ...base, ...style }
      if (href) {
        out.push(
          new ExternalHyperlink({
            link: href,
            children: [
              new TextRun({
                ...merged,
                text: node.text,
                color: merged.color ?? '1D4ED8',
                underline: {},
              }),
            ],
          })
        )
      } else {
        out.push(new TextRun({ ...merged, text: node.text }))
      }
    } else if (node.type === 'hardBreak') {
      out.push(new TextRun({ text: '', break: 1 }))
    } else if (node.type === 'image') {
      const img = imageRun(node)
      if (img) out.push(img)
    }
  }
  return out
}

// ─── Khối ────────────────────────────────────────────────────────────────────

type ListContext = { reference: string; level: number; instance: number }

type BlockContext = {
  /** Thụt lề thêm (twip) — trích dẫn, đoạn thứ hai trong mục danh sách. */
  extraIndent: number
  list?: ListContext
  /** Đoạn đầu của mục danh sách mang số / dấu chấm. */
  numberFirstParagraph?: boolean
  /** Kiểu chữ áp cho cả khối (vd. ô tiêu đề bảng in đậm). */
  runBase?: RunStyle
  nextInstance: () => number
}

function paragraphFrom(node: JSONContent, ctx: BlockContext): Paragraph {
  const attrs = node.attrs ?? {}
  const indentLevel = Number(attrs.indent) || 0
  const left = indentLevel * INDENT_TWIP + ctx.extraIndent
  const isHeading = node.type === 'heading'
  const level = Number(attrs.level) || 1
  // Cỡ tiêu đề khớp CSS trình soạn thảo: 16 / 14 / 13 pt, in đậm.
  const headingSize = level === 1 ? 32 : level === 2 ? 28 : DOCUMENT_PAGE.fontSizePt * 2
  const base: RunStyle = isHeading
    ? { ...ctx.runBase, bold: true, size: headingSize }
    : { ...ctx.runBase }
  const withNumber = ctx.list && ctx.numberFirstParagraph
  return new Paragraph({
    children: inlineChildren(node.content, base),
    alignment: ALIGNMENT[String(attrs.textAlign ?? '')] ?? undefined,
    indent: withNumber
      ? undefined
      : {
          left: left || undefined,
          firstLine: attrs.firstLineIndent ? INDENT_TWIP : undefined,
        },
    numbering: withNumber
      ? { reference: ctx.list!.reference, level: ctx.list!.level, instance: ctx.list!.instance }
      : undefined,
    spacing: {
      before: isHeading ? 12 * TWIP_PER_PT : undefined,
      after: (ctx.list ? 2 : DOCUMENT_PAGE.paragraphAfterPt) * TWIP_PER_PT,
      line: lineSpacing(attrs.lineHeight),
      lineRule: LineRuleType.AUTO,
    },
    keepNext: isHeading || undefined,
  })
}

const NO_BORDER: IBorderOptions = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const THIN_BORDER: IBorderOptions = { style: BorderStyle.SINGLE, size: 4, color: '000000' }

function tableFrom(node: JSONContent, ctx: BlockContext): Table {
  const rows = (node.content ?? []).filter((r) => r.type === 'tableRow')
  const borderless = Boolean(node.attrs?.borderless)
  const border = borderless ? NO_BORDER : THIN_BORDER
  // Số cột = hàng có tổng colspan lớn nhất.
  const colCount = Math.max(
    1,
    ...rows.map((r) =>
      (r.content ?? []).reduce((sum, c) => sum + (Number(c.attrs?.colspan) || 1), 0)
    )
  )
  // Độ rộng cột: lấy từ colwidth (px) của hàng đầu nếu đủ, không thì chia đều.
  const firstRowWidths = (rows[0]?.content ?? []).flatMap((c) => {
    const span = Number(c.attrs?.colspan) || 1
    const widths = Array.isArray(c.attrs?.colwidth) ? (c.attrs.colwidth as number[]) : []
    return Array.from({ length: span }, (_, i) => Number(widths[i]) || 0)
  })
  const knownTotal = firstRowWidths.reduce((a, b) => a + b, 0)
  const columnWidths =
    firstRowWidths.length === colCount && firstRowWidths.every((w) => w > 0)
      ? firstRowWidths.map((w) => Math.round((w / knownTotal) * CONTENT_WIDTH_TWIP))
      : Array.from({ length: colCount }, () => Math.round(CONTENT_WIDTH_TWIP / colCount))

  return new Table({
    width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
    columnWidths,
    layout: TableLayoutType.FIXED,
    borders: {
      top: border,
      bottom: border,
      left: border,
      right: border,
      insideHorizontal: border,
      insideVertical: border,
    },
    rows: rows.map(
      (row, rowIndex) =>
        new TableRow({
          // Chỉ ghi `w:tblHeader` khi đúng là hàng tiêu đề: mammoth (và vài trình đọc khác) coi có thẻ
          // là hàng tiêu đề, kể cả `w:val="false"`.
          tableHeader:
            (rowIndex === 0 && (row.content ?? []).every((c) => c.type === 'tableHeader')) ||
            undefined,
          children: (row.content ?? []).map((cell) => {
            const isHeader = cell.type === 'tableHeader'
            const blocks = blocksFrom(cell.content ?? [], {
              ...ctx,
              extraIndent: 0,
              list: undefined,
              runBase: isHeader ? { ...ctx.runBase, bold: true } : ctx.runBase,
            })
            return new TableCell({
              // Ô Word bắt buộc có ít nhất một đoạn.
              children: blocks.length ? blocks : [new Paragraph({})],
              columnSpan: Number(cell.attrs?.colspan) > 1 ? Number(cell.attrs?.colspan) : undefined,
              rowSpan: Number(cell.attrs?.rowspan) > 1 ? Number(cell.attrs?.rowspan) : undefined,
              shading:
                isHeader && !borderless
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' }
                  : undefined,
              margins: { top: 40, bottom: 40, left: 100, right: 100 },
              borders: { top: border, bottom: border, left: border, right: border },
            })
          }),
        })
    ),
  })
}

function listFrom(node: JSONContent, ctx: BlockContext): Array<Paragraph | Table> {
  const reference = node.type === 'orderedList' ? ORDERED : BULLETS
  const parent = ctx.list
  // Danh sách cùng loại lồng nhau dùng chung instance (cấp con tự đánh lại); khác loại → instance mới.
  const level = parent ? Math.min(parent.level + 1, 8) : 0
  const instance = parent && parent.reference === reference ? parent.instance : ctx.nextInstance()
  const list: ListContext = { reference, level, instance }
  const out: Array<Paragraph | Table> = []
  for (const item of node.content ?? []) {
    if (item.type !== 'listItem') continue
    let first = true
    for (const child of item.content ?? []) {
      if (child.type === 'bulletList' || child.type === 'orderedList') {
        out.push(...listFrom(child, { ...ctx, list }))
        continue
      }
      const blocks = blocksFrom([child], {
        ...ctx,
        list,
        numberFirstParagraph: first,
        extraIndent: first ? 0 : (level + 1) * INDENT_TWIP,
      })
      out.push(...blocks)
      first = false
    }
  }
  return out
}

function blocksFrom(nodes: JSONContent[], ctx: BlockContext): Array<Paragraph | Table> {
  const out: Array<Paragraph | Table> = []
  for (const node of nodes) {
    switch (node.type) {
      case 'paragraph':
      case 'heading':
        out.push(paragraphFrom(node, ctx))
        break
      case 'bulletList':
      case 'orderedList':
        out.push(...listFrom(node, ctx))
        break
      case 'blockquote':
        out.push(
          ...blocksFrom(node.content ?? [], { ...ctx, extraIndent: ctx.extraIndent + INDENT_TWIP })
        )
        break
      case 'table':
        out.push(tableFrom(node, ctx))
        break
      case 'horizontalRule':
        out.push(
          new Paragraph({
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } },
            spacing: { after: DOCUMENT_PAGE.paragraphAfterPt * TWIP_PER_PT },
          })
        )
        break
      case 'pageBreak':
        out.push(new Paragraph({ children: [new PageBreak()] }))
        break
      default:
        if (node.content?.length) out.push(...blocksFrom(node.content, ctx))
    }
  }
  return out
}

function numberingLevels(kind: 'bullet' | 'ordered') {
  const bullets = ['•', '◦', '▪']
  const formats = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN]
  return Array.from({ length: 9 }, (_, level) => ({
    level,
    format: kind === 'bullet' ? LevelFormat.BULLET : formats[level % 3],
    text: kind === 'bullet' ? bullets[level % 3] : `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: {
      paragraph: { indent: { left: (level + 1) * INDENT_TWIP, hanging: 360 } },
    },
  }))
}

/** Dựng file Word (A4, lề + kiểu chữ văn bản hành chính) từ nội dung trình soạn thảo. */
export function buildDocxDocument(doc: JSONContent, options: { title?: string } = {}): Document {
  let instance = 0
  const ctx: BlockContext = { extraIndent: 0, nextInstance: () => ++instance }
  const children = blocksFrom(doc.content ?? [], ctx)
  const p = DOCUMENT_PAGE
  return new Document({
    title: options.title,
    creator: 'Talent Management',
    styles: {
      default: {
        document: {
          run: { font: p.fontFamily, size: p.fontSizePt * 2 },
          paragraph: {
            spacing: { line: lineSpacing(p.lineHeight), after: p.paragraphAfterPt * TWIP_PER_PT },
          },
        },
      },
    },
    numbering: {
      config: [
        { reference: BULLETS, levels: numberingLevels('bullet') },
        { reference: ORDERED, levels: numberingLevels('ordered') },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: Math.round(p.widthCm * TWIP_PER_CM),
              height: Math.round(p.heightCm * TWIP_PER_CM),
            },
            margin: {
              top: Math.round(p.marginTopCm * TWIP_PER_CM),
              bottom: Math.round(p.marginBottomCm * TWIP_PER_CM),
              left: Math.round(p.marginLeftCm * TWIP_PER_CM),
              right: Math.round(p.marginRightCm * TWIP_PER_CM),
            },
          },
        },
        children: children.length ? children : [new Paragraph({})],
      },
    ],
  })
}

export async function docxBlobFromContent(doc: JSONContent, title?: string): Promise<Blob> {
  return Packer.toBlob(buildDocxDocument(await prepareImages(doc), { title }))
}

/**
 * docx chỉ nhận PNG / JPG / GIF / BMP nhúng sẵn: ảnh WebP hoặc ảnh từ địa chỉ ngoài được vẽ lại
 * thành PNG (ảnh ngoài lỗi CORS thì bỏ qua). Chạy trên trình duyệt.
 */
async function prepareImages(doc: JSONContent): Promise<JSONContent> {
  const pending: Promise<void>[] = []
  const walk = (node: JSONContent): JSONContent => {
    const copy: JSONContent = { ...node, attrs: node.attrs ? { ...node.attrs } : undefined }
    if (
      node.type === 'image' &&
      typeof node.attrs?.src === 'string' &&
      !decodeDataUrlImage(node.attrs.src)
    ) {
      pending.push(
        rasterizeToPng(node.attrs.src)
          .then((png) => {
            copy.attrs = {
              ...copy.attrs,
              ...png,
              width: copy.attrs?.width || png.width,
              height: copy.attrs?.height || png.height,
            }
          })
          .catch(() => undefined)
      )
    }
    if (node.content) copy.content = node.content.map(walk)
    return copy
  }
  const result = walk(doc)
  await Promise.all(pending)
  return result
}

function rasterizeToPng(src: string): Promise<{ src: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('canvas'))
        return
      }
      ctx.drawImage(img, 0, 0)
      try {
        resolve({
          src: canvas.toDataURL('image/png'),
          width: img.naturalWidth,
          height: img.naturalHeight,
        })
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = () => reject(new Error('image'))
    img.src = src
  })
}
