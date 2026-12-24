/**
 * Khổ giấy + kiểu chữ mặc định của văn bản hành chính (Nghị định 30/2020/NĐ-CP): A4,
 * lề trái 3 cm, phải 2 cm, trên / dưới 2 cm, Times New Roman 13 pt. Dùng chung cho trình
 * soạn thảo, bản in / PDF và file Word xuất ra để ba nơi trông giống nhau.
 */
export const DOCUMENT_PAGE = {
  widthCm: 21,
  heightCm: 29.7,
  marginTopCm: 2,
  marginBottomCm: 2,
  marginLeftCm: 3,
  marginRightCm: 2,
  fontFamily: 'Times New Roman',
  fontSizePt: 13,
  /** Hệ số giãn dòng kiểu Word (Multiple). */
  lineHeight: 1.15,
  paragraphAfterPt: 6,
} as const

/**
 * Giãn dòng "1" của Word ≈ 1,15 lần cỡ chữ với Times New Roman; CSS `line-height: 1` = đúng cỡ chữ.
 * Giá trị lưu trong văn bản là hệ số Word, quy ra CSS bằng hệ số này để màn hình khớp file Word.
 */
export const WORD_LINE_TO_CSS = 1.15

export function cssLineHeight(wordMultiple: number | string): string {
  const n = Number(wordMultiple)
  return Number.isFinite(n) && n > 0 ? (n * WORD_LINE_TO_CSS).toFixed(3) : ''
}

export const DOCUMENT_FONT_FAMILIES = [
  'Times New Roman',
  'Arial',
  'Calibri',
  'Cambria',
  'Tahoma',
  'Verdana',
] as const

export const DOCUMENT_FONT_SIZES = [
  8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 48,
] as const

export const DOCUMENT_LINE_HEIGHTS = ['1', '1.15', '1.5', '2'] as const

/**
 * CSS nội dung văn bản, gắn dưới `scope` (vd. `.hr-doc-page` trong trình soạn thảo,
 * `body` khi in). Chỉ phần kiểu chữ / bảng / ngắt trang — khung trang do nơi dùng tự lo.
 */
export function documentContentCss(scope: string): string {
  const p = DOCUMENT_PAGE
  return `
${scope} {
  font-family: "${p.fontFamily}", Times, serif;
  font-size: ${p.fontSizePt}pt;
  line-height: ${cssLineHeight(p.lineHeight)};
  color: #000;
  overflow-wrap: break-word;
}
${scope} p { margin: 0 0 ${p.paragraphAfterPt}pt; }
${scope} h1, ${scope} h2, ${scope} h3 { font-weight: 700; margin: 12pt 0 ${p.paragraphAfterPt}pt; line-height: 1.25; }
${scope} h1 { font-size: 16pt; }
${scope} h2 { font-size: 14pt; }
${scope} h3 { font-size: ${p.fontSizePt}pt; }
${scope} ul, ${scope} ol { margin: 0 0 ${p.paragraphAfterPt}pt; padding-left: 1.27cm; }
${scope} ul { list-style: disc; }
${scope} ol { list-style: decimal; }
${scope} ul ul { list-style: circle; }
${scope} ul ul ul { list-style: square; }
${scope} ol ol { list-style: lower-alpha; }
${scope} li > p { margin: 0 0 2pt; }
${scope} a { color: #1d4ed8; text-decoration: underline; }
${scope} blockquote { margin: 0 0 ${p.paragraphAfterPt}pt; padding-left: 10pt; border-left: 3px solid #cbd5e1; color: #334155; }
${scope} hr { border: 0; border-top: 1px solid #000; margin: 8pt 0; }
${scope} img { max-width: 100%; height: auto; vertical-align: bottom; }
${scope} table { border-collapse: collapse; width: 100%; margin: 0 0 ${p.paragraphAfterPt}pt; table-layout: fixed; }
${scope} td, ${scope} th { border: 1px solid #000; padding: 3pt 5pt; vertical-align: top; position: relative; }
${scope} th { background: #f1f5f9; font-weight: 700; }
${scope} td > p, ${scope} th > p { margin: 0; }
${scope} table[data-borderless] td, ${scope} table[data-borderless] th { border-color: transparent; background: transparent; }
${scope} mark { padding: 0; }
`
}
