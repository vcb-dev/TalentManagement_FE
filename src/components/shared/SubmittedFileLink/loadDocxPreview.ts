import { docxToEditorHtml } from '@/features/hr-documents/editor/importDocx'
import { buildDocxPreviewDocument } from './docxPreviewDocument'

export interface DocxPreview {
  /** Trang HTML hoàn chỉnh cho `<iframe srcdoc>`. */
  html: string
  file: Blob
}

/** Tải file Word từ kho file và chuyển thành trang xem. Nạp động: kéo theo bộ đọc Word khá nặng. */
export async function loadDocxPreview(url: string): Promise<DocxPreview> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Không tải được file (HTTP ${res.status})`)
  const file = await res.blob()
  const html = await docxToEditorHtml(await file.arrayBuffer())
  return { html: buildDocxPreviewDocument(html), file }
}
