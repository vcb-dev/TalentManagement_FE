import { generateJSON } from '@tiptap/react'
import { hrDocumentApi } from './api'
import { safeDownloadName } from './documentUtils'
import { docxBlobFromContent } from './editor/exportDocx'
import { buildEditorExtensions } from './editor/extensions'
import type { HrDocument, HrDocumentOwner } from './types'

/** Signed URL có `Content-Disposition: attachment` → điều hướng tới nó chỉ tải file, không rời trang. */
export function triggerUrlDownload(url: string) {
  const a = document.createElement('a')
  a.href = url
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Mở file trong tab mới. Tab được mở ngay trong lúc bấm (trước khi chờ API) để trình duyệt
 * không chặn popup, rồi mới trỏ tới signed URL.
 */
export async function openFileInNewTab(owner: HrDocumentOwner, doc: HrDocument) {
  const win = window.open('', '_blank')
  try {
    const { url } = await hrDocumentApi.fileUrl(owner, doc.id, false)
    if (win) win.location.href = url
    else window.location.assign(url)
  } catch (err) {
    win?.close()
    throw err
  }
}

export async function downloadStoredFile(owner: HrDocumentOwner, doc: HrDocument) {
  const { url } = await hrDocumentApi.fileUrl(owner, doc.id, true)
  triggerUrlDownload(url)
}

/** Văn bản soạn thảo → tải về dạng .docx. */
export async function downloadEditorDocAsDocx(owner: HrDocumentOwner, doc: HrDocument) {
  const detail = await hrDocumentApi.get(owner, doc.id)
  const json = generateJSON(detail.contentHtml ?? '<p></p>', buildEditorExtensions())
  const blob = await docxBlobFromContent(json, detail.title)
  saveBlob(blob, safeDownloadName(detail.title, 'docx'))
}

/** Lấy nội dung file gốc (Word, Excel) để xem / chuyển sang soạn thảo ngay trong trang. */
export async function fetchStoredFileBytes(
  owner: HrDocumentOwner,
  doc: HrDocument
): Promise<ArrayBuffer> {
  const { url } = await hrDocumentApi.fileUrl(owner, doc.id, false)
  const res = await fetch(url)
  if (!res.ok) throw new Error('Không tải được file gốc — vui lòng thử lại')
  return res.arrayBuffer()
}
