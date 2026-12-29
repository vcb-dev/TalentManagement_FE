import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { z } from 'zod'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/** UUID for client-only keys (form rows, etc.). Works on http://LAN IP where randomUUID is unavailable. */
export function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function safeParse<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  data: unknown,
  context: string
): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    console.error(`[API Contract Violation] ${context}`, result.error.flatten())
    if (import.meta.env.PROD) {
      // Sentry.captureException(result.error, { extra: { context } })
    }
    throw new Error(`Invalid API response shape: ${context}`)
  }
  return result.data
}

/** Đường dẫn kiểu cũ `/uploads/...` → URL đầy đủ của BE; link khác giữ nguyên. */
export function resolveFileUrl(url: string | null | undefined): string {
  if (!url) return ''
  const cleanUrl = url.trim()
  if (!cleanUrl.startsWith('/uploads/')) return cleanUrl
  const apiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
  return apiBase ? `${apiBase}${cleanUrl}` : cleanUrl
}

/**
 * File Word (.docx) nằm trong kho của hệ thống → web tự đọc và hiện được, không cần tải về.
 * Nhận cả link Supabase cũ (`/storage/v1/object/public/…`) còn trong dữ liệu chưa đổi sang kho mới.
 */
export function isStoredDocxUrl(url: string | null | undefined): boolean {
  const path = resolveFileUrl(url).split(/[?#]/)[0] ?? ''
  return /\/(storage\/(files|v1\/object\/public)|uploads)\/.+\.docx$/i.test(path)
}
