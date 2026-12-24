import { DOCUMENT_PAGE, documentContentCss } from './documentPage'

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

/** Trang HTML để in: khổ A4 + lề văn bản hành chính, cùng kiểu chữ với trình soạn thảo. */
export function buildPrintHtml(contentHtml: string, title: string): string {
  const p = DOCUMENT_PAGE
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
@page { size: A4; margin: ${p.marginTopCm}cm ${p.marginRightCm}cm ${p.marginBottomCm}cm ${p.marginLeftCm}cm; }
html, body { margin: 0; padding: 0; background: #fff; }
${documentContentCss('body')}
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.hr-page-break { break-after: page; page-break-after: always; height: 0; border: 0; }
table { break-inside: auto; }
tr { break-inside: avoid; }
@media screen {
  html { background: #e2e8f0; }
  body { width: ${p.widthCm - p.marginLeftCm - p.marginRightCm}cm; margin: 24px auto; padding: ${p.marginTopCm}cm ${p.marginRightCm}cm ${p.marginBottomCm}cm ${p.marginLeftCm}cm; box-shadow: 0 2px 12px rgba(15,23,42,.15); }
}
</style>
</head>
<body>${contentHtml}</body>
</html>`
}

/**
 * Mở cửa sổ in của trình duyệt (chọn "Lưu dưới dạng PDF" để ra file PDF). `contentHtml` là
 * HTML trình soạn thảo xuất ra (đã qua schema TipTap, không có script).
 */
export function printDocument(contentHtml: string, title: string): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000')
  if (!win) return false
  win.document.open()
  win.document.write(buildPrintHtml(contentHtml, title))
  win.document.close()
  const images = Array.from(win.document.images)
  const ready = Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve()
            img.onerror = () => resolve()
          })
    )
  )
  void ready.then(() => {
    win.focus()
    win.print()
  })
  return true
}
