/** Chiều rộng vùng chữ trang A4 (21 − 3 − 2 cm) ≈ 604,7 px ở 96 dpi. */
export const CONTENT_WIDTH_PX = 604
const MAX_SOURCE_BYTES = 10 * 1024 * 1024
const MAX_DIMENSION = 1600

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Không đọc được ảnh'))
    reader.readAsDataURL(blob)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Ảnh bị lỗi hoặc không đúng định dạng'))
    img.src = src
  })
}

/** Kích thước hiển thị mặc định: vừa khổ giấy, không phóng to ảnh nhỏ. */
export function fitToContentWidth(
  width: number,
  height: number
): { width: number; height: number } {
  if (width <= CONTENT_WIDTH_PX) return { width: Math.round(width), height: Math.round(height) }
  const ratio = CONTENT_WIDTH_PX / width
  return { width: CONTENT_WIDTH_PX, height: Math.round(height * ratio) }
}

/**
 * Ảnh chèn vào văn bản được nhúng thẳng (base64) để văn bản tự chứa — xuất Word / in không cần
 * tải ảnh từ nơi khác. Ảnh lớn được thu nhỏ (cạnh dài tối đa 1600 px) để văn bản không quá nặng.
 */
export async function fileToEditorImage(
  file: File
): Promise<{ src: string; width: number; height: number }> {
  if (!file.type.startsWith('image/')) throw new Error('Chỉ chèn được ảnh JPG, PNG, WebP hoặc GIF')
  if (file.size > MAX_SOURCE_BYTES) throw new Error('Ảnh quá lớn — tối đa 10MB')
  const original = await readAsDataUrl(file)
  const img = await loadImage(original)
  const longest = Math.max(img.naturalWidth, img.naturalHeight)
  let src = original
  let width = img.naturalWidth
  let height = img.naturalHeight
  if (longest > MAX_DIMENSION || (file.size > 400 * 1024 && file.type !== 'image/gif')) {
    const scale = Math.min(1, MAX_DIMENSION / longest)
    width = Math.round(img.naturalWidth * scale)
    height = Math.round(img.naturalHeight * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      // PNG giữ nền trong suốt (logo, chữ ký); ảnh chụp chuyển JPEG cho nhẹ.
      const keepPng = file.type === 'image/png'
      if (!keepPng) {
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, width, height)
      }
      ctx.drawImage(img, 0, 0, width, height)
      src = keepPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85)
    }
  }
  return { src, ...fitToContentWidth(width, height) }
}
