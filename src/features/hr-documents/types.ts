export type HrDocumentScope = 'EMPLOYEE' | 'LIBRARY'
export type HrDocumentKind = 'FILE' | 'EDITOR'

export type HrDocumentPerson = { id: string; name: string }

/** Dòng tài liệu trong danh sách — không kèm nội dung văn bản. */
export type HrDocument = {
  id: string
  categoryId: string
  userId: string | null
  title: string
  kind: HrDocumentKind
  /** Có file (file tải lên, hoặc file gốc của văn bản đã chuyển sang soạn thảo). */
  hasFile: boolean
  fileName: string | null
  mimeType: string | null
  sizeBytes: number | null
  /** `YYYY-MM-DD` */
  issuedOn: string | null
  expiresOn: string | null
  note: string | null
  createdAt: string
  updatedAt: string
  createdBy: HrDocumentPerson | null
  updatedBy: HrDocumentPerson | null
}

export type HrDocumentDetail = HrDocument & { contentHtml: string | null }

export type HrDocumentCategory = {
  id: string
  scope: HrDocumentScope
  name: string
  description: string | null
  sortOrder: number
  documentCount: number
}

export type HrDocumentCategoryWithDocs = Omit<HrDocumentCategory, 'documentCount'> & {
  documents: HrDocument[]
}

/**
 * Chủ sở hữu tài liệu:
 * - `employee`: HR / admin xem hồ sơ một nhân sự (`/hr-documents/employees/:userId`).
 * - `self`: nhân sự xem giấy tờ của chính mình (`/me/hr-documents`, chỉ đọc).
 * - `library`: kho tài liệu hành chính (`/hr-documents/library`, chỉ admin).
 */
export type HrDocumentOwner =
  | { kind: 'employee'; userId: string }
  | { kind: 'self' }
  | { kind: 'library' }

/** Trường không truyền = giữ nguyên; `null` = xoá (ngày, ghi chú). */
export type HrDocumentSaveInput = {
  categoryId?: string
  title?: string
  issuedOn?: string | null
  expiresOn?: string | null
  note?: string | null
  /** File tải lên / thay file. */
  file?: File
  /** HTML văn bản soạn thảo. */
  contentHtml?: string
}

export type HrDocumentCategoryInput = {
  name?: string
  description?: string | null
}
