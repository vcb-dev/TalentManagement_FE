import { DOCUMENT_PAGE, documentContentCss } from '@/features/hr-documents/editor/documentPage'
import { INDENT_STEP_CM, MAX_INDENT } from '@/features/hr-documents/editor/extensions'

const REMOVED_TAGS =
  'script, style, link, meta, base, iframe, frame, object, embed, form, svg, math, template'
const SAFE_LINK_RE = /^(https?:|mailto:)/i
const SAFE_IMAGE_RE = /^data:image\//i

/** Trong khung xem: không chạy mã, không gọi ra mạng; ảnh chỉ lấy từ chính file Word. */
const PREVIEW_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'"

function previewCss(): string {
  const p = DOCUMENT_PAGE
  const indents = Array.from(
    { length: MAX_INDENT },
    (_, i) =>
      `body [data-indent="${i + 1}"] { margin-left: ${((i + 1) * INDENT_STEP_CM).toFixed(2)}cm; }`
  ).join('\n')
  return `
html { background: #f1f5f9; }
${documentContentCss('body')}
body {
  box-sizing: border-box;
  max-width: ${p.widthCm}cm;
  min-height: calc(100vh - 32px);
  margin: 16px auto;
  padding: ${p.marginTopCm}cm ${p.marginRightCm}cm ${p.marginBottomCm}cm ${p.marginLeftCm}cm;
  background: #fff;
  box-shadow: 0 1px 4px rgb(15 23 42 / 0.15);
}
body [data-first-line-indent] { text-indent: ${INDENT_STEP_CM}cm; }
${indents}
@media (max-width: 720px) {
  body { margin: 0; padding: 16px; min-height: 100vh; box-shadow: none; }
}
`
}

/**
 * Bọc HTML chuyển từ file Word thành một trang riêng cho `<iframe srcdoc sandbox>`. File do người khác
 * nộp nên lọc thêm một lớp: bỏ thẻ chạy mã, thuộc tính `on*`, link lạ (`javascript:`…), ảnh ngoài.
 */
export function buildDocxPreviewDocument(contentHtml: string): string {
  const doc = new DOMParser().parseFromString(contentHtml, 'text/html')
  doc.querySelectorAll(REMOVED_TAGS).forEach((el) => el.remove())
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const { name } of Array.from(el.attributes)) {
      if (/^on/i.test(name)) el.removeAttribute(name)
    }
  })
  doc.querySelectorAll('a').forEach((a) => {
    const href = a.getAttribute('href')?.trim() ?? ''
    if (SAFE_LINK_RE.test(href)) {
      a.setAttribute('target', '_blank')
      a.setAttribute('rel', 'noopener noreferrer')
    } else if (!href.startsWith('#')) {
      a.removeAttribute('href')
    }
  })
  doc.querySelectorAll('img').forEach((img) => {
    if (!SAFE_IMAGE_RE.test(img.getAttribute('src') ?? '')) img.remove()
  })
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${previewCss()}</style></head><body>${doc.body.innerHTML}</body></html>`
}
