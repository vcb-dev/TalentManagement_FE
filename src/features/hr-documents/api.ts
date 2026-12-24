import { apiClient } from '@/lib/axios'
import { isMockApiEnabled } from '@/lib/mockEnv'
import type {
  HrDocumentCategory,
  HrDocumentCategoryInput,
  HrDocumentCategoryWithDocs,
  HrDocumentDetail,
  HrDocumentOwner,
  HrDocumentSaveInput,
  HrDocumentScope,
} from './types'

function mockUnsupported(): never {
  throw new Error('Chế độ mock chưa hỗ trợ tài liệu hành chính')
}

export function hrDocumentBasePath(owner: HrDocumentOwner): string {
  if (owner.kind === 'employee') return `/hr-documents/employees/${owner.userId}`
  if (owner.kind === 'self') return '/me/hr-documents'
  return '/hr-documents/library'
}

/**
 * Luôn gửi multipart: văn bản soạn thảo (HTML, có thể kèm ảnh) đi dưới dạng file `content`
 * vì JSON body của BE giới hạn 100 KB.
 */
export function toHrDocumentFormData(input: HrDocumentSaveInput): FormData {
  const body = new FormData()
  const fields = ['categoryId', 'title', 'issuedOn', 'expiresOn', 'note'] as const
  for (const key of fields) {
    const value = input[key]
    if (value === undefined) continue
    body.append(key, value ?? '')
  }
  if (input.file) body.append('file', input.file, input.file.name)
  if (input.contentHtml !== undefined) {
    body.append(
      'content',
      new Blob([input.contentHtml], { type: 'text/html;charset=utf-8' }),
      'content.html'
    )
  }
  return body
}

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

export const hrDocumentApi = {
  list: async (owner: HrDocumentOwner) => {
    if (isMockApiEnabled()) return [] as HrDocumentCategoryWithDocs[]
    const res = await apiClient.get<HrDocumentCategoryWithDocs[]>(hrDocumentBasePath(owner))
    return res.data
  },

  get: async (owner: HrDocumentOwner, id: string) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.get<HrDocumentDetail>(`${hrDocumentBasePath(owner)}/${id}`)
    return res.data
  },

  /** Signed URL 5 phút. `download` = tải về với tên file gốc. */
  fileUrl: async (owner: HrDocumentOwner, id: string, download: boolean) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.get<{
      url: string
      fileName: string | null
      mimeType: string | null
    }>(`${hrDocumentBasePath(owner)}/${id}/file-url`, {
      params: download ? { download: 1 } : undefined,
    })
    return res.data
  },

  create: async (owner: HrDocumentOwner, input: HrDocumentSaveInput) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.post<HrDocumentDetail>(
      hrDocumentBasePath(owner),
      toHrDocumentFormData(input),
      MULTIPART
    )
    return res.data
  },

  update: async (owner: HrDocumentOwner, id: string, input: HrDocumentSaveInput) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.patch<HrDocumentDetail>(
      `${hrDocumentBasePath(owner)}/${id}`,
      toHrDocumentFormData(input),
      MULTIPART
    )
    return res.data
  },

  remove: async (owner: HrDocumentOwner, id: string) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.delete<{ id: string }>(`${hrDocumentBasePath(owner)}/${id}`)
    return res.data
  },
}

const CATEGORIES = '/hr-documents/categories'

/** Đầu mục — chỉ admin (`hr.documents.manage`). */
export const hrDocumentCategoryApi = {
  list: async (scope: HrDocumentScope) => {
    if (isMockApiEnabled()) return [] as HrDocumentCategory[]
    const res = await apiClient.get<HrDocumentCategory[]>(CATEGORIES, { params: { scope } })
    return res.data
  },

  create: async (scope: HrDocumentScope, input: HrDocumentCategoryInput) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.post<HrDocumentCategory>(CATEGORIES, { scope, ...input })
    return res.data
  },

  update: async (id: string, input: HrDocumentCategoryInput) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.patch<HrDocumentCategory>(`${CATEGORIES}/${id}`, input)
    return res.data
  },

  remove: async (id: string) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.delete<{ id: string }>(`${CATEGORIES}/${id}`)
    return res.data
  },

  reorder: async (scope: HrDocumentScope, ids: string[]) => {
    if (isMockApiEnabled()) mockUnsupported()
    const res = await apiClient.put<HrDocumentCategory[]>(`${CATEGORIES}/order`, { scope, ids })
    return res.data
  },
}
