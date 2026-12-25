/**
 * File do BE trả về sau khi upload vào `folder`: link kho file `https://<BE>/storage/files/<folder>/…`
 * hoặc đường dẫn kiểu cũ `/uploads/<folder>/…`.
 */
export function isUploadedFileRef(ref: string, folder: string): boolean {
  const t = ref.trim()
  if (/\s/.test(t)) return false
  const path = t.replace(/^https?:\/\/[^/?#]+(?=\/storage\/files\/)/i, '')
  return [`/storage/files/${folder}/`, `/uploads/${folder}/`].some(
    (prefix) => path.startsWith(prefix) && path.length > prefix.length
  )
}

/** URL hiển thị ảnh: URL đầy đủ, `/uploads/...` (ghép host API khi cần), hoặc đường dẫn FE tĩnh (vd. `/Image_VCB/...`). */
export function resolvePublicAssetUrl(ref: string | null | undefined): string | undefined {
  const t = ref?.trim()
  if (!t) return undefined
  if (/^(https?|data):/i.test(t)) return t
  const path = t.startsWith('/') ? t : `/${t}`
  const base = import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? ''
  if (path.startsWith('/uploads/')) {
    // Dev: dùng URL tương đối cùng origin với Vite (:5173) để proxy `/uploads` luôn trúng BE.
    // Tránh lỗi preview khi trang chạy localhost:5173 nhưng img gọi thẳng host/port API khác (tunnel, firewall, v.v.).
    if (import.meta.env.DEV) return path
    if (base) return `${base}${path}`
    return path
  }
  return path
}
