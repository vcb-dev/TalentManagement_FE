import type { HrDocument } from './types'

/** Khớp BE (`hr-document-input.util.ts`). */
export const HR_DOCUMENT_MAX_FILE_BYTES = 20 * 1024 * 1024
export const HR_DOCUMENT_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'jpg',
  'jpeg',
  'png',
  'webp',
])

export type HrFileKind = 'pdf' | 'word' | 'excel' | 'image' | 'editor' | 'other'

export function fileExtension(name: string | null | undefined): string {
  return /\.([a-z0-9]+)$/i.exec(name ?? '')?.[1]?.toLowerCase() ?? ''
}

/** Lỗi hiển thị cho người dùng, hoặc `null` nếu file hợp lệ. */
export function validateHrDocumentFile(file: File): string | null {
  if (!ALLOWED_EXTENSIONS.has(fileExtension(file.name))) {
    return 'Chỉ nhận file PDF, Word (.doc, .docx), Excel (.xls, .xlsx) hoặc ảnh JPG/PNG/WebP'
  }
  if (file.size > HR_DOCUMENT_MAX_FILE_BYTES) {
    return `File quá lớn — tối đa 20MB (file hiện tại ${(file.size / 1024 / 1024).toFixed(1)}MB)`
  }
  if (file.size === 0) return 'File rỗng'
  return null
}

export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[a-z0-9]{1,5}$/i, '').trim()
  return (base || name).slice(0, 200)
}

export function hrFileKind(doc: Pick<HrDocument, 'kind' | 'mimeType' | 'fileName'>): HrFileKind {
  if (doc.kind === 'EDITOR') return 'editor'
  const ext = fileExtension(doc.fileName)
  const mime = doc.mimeType ?? ''
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image'
  if (['doc', 'docx'].includes(ext) || mime.includes('word')) return 'word'
  if (['xls', 'xlsx'].includes(ext) || mime.includes('excel') || mime.includes('spreadsheet')) {
    return 'excel'
  }
  return 'other'
}

/** File gốc .docx mở được bằng trình soạn thảo (.doc đời cũ thì không). */
export function canOpenInEditor(
  doc: Pick<HrDocument, 'hasFile' | 'fileName' | 'mimeType'>
): boolean {
  if (!doc.hasFile) return false
  return (
    fileExtension(doc.fileName) === 'docx' ||
    doc.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  )
}

/** PDF / ảnh xem thẳng trên trình duyệt; Word / Excel thì tải về. */
export function canPreviewInBrowser(
  doc: Pick<HrDocument, 'kind' | 'mimeType' | 'fileName'>
): boolean {
  const kind = hrFileKind(doc)
  return kind === 'pdf' || kind === 'image'
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

/** `YYYY-MM-DD` → `dd/mm/yyyy`. */
export function formatDateVi(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/** Ngày hôm nay theo giờ Việt Nam, dạng `YYYY-MM-DD`. */
export function todayVnIso(now = new Date()): string {
  return new Date(now.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

export const EXPIRY_SOON_DAYS = 30

export type ExpiryStatus =
  | { tone: 'expired'; label: string }
  | { tone: 'soon'; label: string; days: number }
  | null

/** Hết hạn / sắp hết hạn (≤ 30 ngày). Không có ngày hết hạn hoặc còn xa → `null`. */
export function expiryStatus(expiresOn: string | null | undefined, todayIso: string): ExpiryStatus {
  if (!expiresOn) return null
  const days = Math.round(
    (Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / 86_400_000
  )
  if (!Number.isFinite(days)) return null
  if (days < 0) return { tone: 'expired', label: 'Đã hết hạn' }
  if (days <= EXPIRY_SOON_DAYS) {
    return { tone: 'soon', label: days === 0 ? 'Hết hạn hôm nay' : `Còn ${days} ngày`, days }
  }
  return null
}

export function matchesDocumentSearch(doc: HrDocument, query: string): boolean {
  const q = normalizeSearch(query)
  if (!q) return true
  return [doc.title, doc.fileName, doc.note].some((v) => normalizeSearch(v ?? '').includes(q))
}

/** Bỏ dấu tiếng Việt để tìm "hop dong" ra "Hợp đồng". */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

/** Tên file .docx an toàn cho hệ điều hành, giữ tiếng Việt. */
export function safeDownloadName(title: string, ext: string): string {
  const base = Array.from(title, (ch) => (ch.charCodeAt(0) < 32 ? ' ' : ch))
    .join('')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150)
  return `${base || 'tai-lieu'}.${ext}`
}
