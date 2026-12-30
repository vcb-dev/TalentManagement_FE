import { apiClient } from '@/lib/axios'
import { isMockApiEnabled } from '@/lib/mockEnv'
import { safeParse } from '@/lib/utils'
import type { CreateEmployeeInput, PatchEmployeeInput } from '@/types/api'
import type { z } from 'zod'
import type { IHrEmployeeProfileState } from './components/HrEmployeeProfile/HrEmployeeProfile'
import {
  getMockEmployeeById,
  getMockEmployeeProfileById,
  getMockEmployees,
  getMockEmployeesExport,
  mockCreateEmployee,
  mockDeactivateEmployee,
  mockPatchEmployee,
  mockSetEmployeeCareer,
  mockUpdateEmployeeProfile,
  type CreateEmployeeMeta,
} from './mock/mockEmployeesData'
import {
  cultureClassesApiSchema,
  employeeApiSchema,
  employeeExportApiSchema,
  employeeListApiSchema,
  promotionScanApiSchema,
  tenureMilestonesApiSchema,
} from './schemas'
import { pickEmployeeListFilters } from './employeeListFilters'
import type { EditEmployeeBody, EmployeeCareerPlacement, EmployeeFilters } from './types'

export type { CreateEmployeeMeta }

export type IdCardPhotoField = 'attachmentIdFront' | 'attachmentIdBack'
export type PrivateDocField = IdCardPhotoField | 'cvAttachmentRef'

export type EmployeeOrgChange = {
  id: string
  field: string
  fieldLabel: string
  fromLabel: string | null
  toLabel: string | null
  changedAt: string
  changedByName: string | null
}

/**
 * GET /employees/hr/:id/order-number — vị trí trong dự án đang tham gia (không có thì trong
 * team chính), tăng dần theo ngày bắt đầu làm việc. Tính lúc đọc, không phải STT trong mã NV.
 */
export type EmployeeOrderNumber = {
  /** `null` = không xếp số, xem `reason`. */
  position: number | null
  total: number
  scope: 'PROJECT' | 'TEAM' | null
  groupName: string | null
  reason: 'INACTIVE' | 'NO_START_DATE' | 'NO_GROUP' | null
}

function statusToApi(status: EmployeeFilters['status']): string | undefined {
  if (!status) return undefined
  return status.toUpperCase()
}

function filterParams(filters: Omit<EmployeeFilters, 'page' | 'pageSize'>) {
  return {
    ...(filters.roles?.trim()
      ? { roles: filters.roles.trim() }
      : filters.role
        ? { role: filters.role }
        : {}),
    status: statusToApi(filters.status),
    search: filters.search,
    ...pickEmployeeListFilters(filters),
    positionIds: filters.positionIds,
    cultureClassId: filters.cultureClassId,
  }
}

export const employeeApi = {
  getAll: async (filters: EmployeeFilters) => {
    if (isMockApiEnabled()) {
      const raw = getMockEmployees(filters)
      return safeParse(employeeListApiSchema, raw, 'GET /employees (mock)')
    }
    const res = await apiClient.get<unknown>('/employees', {
      params: {
        page: filters.page,
        pageSize: filters.pageSize,
        ...filterParams(filters),
        pendingPromotion: filters.pendingPromotion,
      },
    })
    return safeParse(employeeListApiSchema, res.data, 'GET /employees')
  },

  /** Toàn bộ nhân sự theo bộ lọc, kèm trường hồ sơ (CCCD, địa chỉ…) để xuất Excel. */
  getExportRows: async (filters: Omit<EmployeeFilters, 'page' | 'pageSize'>) => {
    if (isMockApiEnabled()) {
      const raw = getMockEmployeesExport(filters)
      return safeParse(employeeExportApiSchema, raw, 'GET /employees/export (mock)')
    }
    const res = await apiClient.get<unknown>('/employees/export', {
      params: filterParams(filters),
    })
    return safeParse(employeeExportApiSchema, res.data, 'GET /employees/export')
  },

  getById: async (id: string) => {
    if (isMockApiEnabled()) {
      const row = getMockEmployeeById(id)
      if (!row) {
        const err = new Error('Not found') as Error & { status?: number }
        err.status = 404
        throw err
      }
      return safeParse(employeeApiSchema, row, `GET /employees/${id} (mock)`)
    }
    const res = await apiClient.get<unknown>(`/employees/${id}`)
    return safeParse(employeeApiSchema, res.data, `GET /employees/${id}`)
  },

  /** GET /employees/next-identifier — mã định danh NV sẽ được tự cấp (người vào gần nhất + 1). */
  getNextIdentifier: async (): Promise<string | null> => {
    if (isMockApiEnabled()) return null
    const res = await apiClient.get<{ employeeIdentifier?: unknown }>('/employees/next-identifier')
    const code = res.data?.employeeIdentifier
    return typeof code === 'string' && code.trim() ? code.trim() : null
  },

  create: async (input: CreateEmployeeInput, meta?: CreateEmployeeMeta) => {
    if (isMockApiEnabled()) {
      return safeParse(employeeApiSchema, mockCreateEmployee(input, meta), 'POST /employees (mock)')
    }
    const res = await apiClient.post<unknown>('/employees', input)
    return safeParse(employeeApiSchema, res.data, 'POST /employees')
  },

  /** Đặt cấp + sao cho một nhân sự — chỉ admin (`career.level.edit`). */
  setCareer: async (id: string, placement: EmployeeCareerPlacement): Promise<void> => {
    if (isMockApiEnabled()) {
      mockSetEmployeeCareer(id, placement)
      return
    }
    await apiClient.patch(`/employees/${id}/career`, placement)
  },

  /** Quét toàn công ty, đưa người đủ điều kiện lên Biết việc vào danh sách chờ duyệt. */
  scanPromotions: async () => {
    if (isMockApiEnabled()) return { added: 0, total: 0 }
    const res = await apiClient.post<unknown>('/employees/career/scan-promotions')
    return safeParse(promotionScanApiSchema, res.data, 'POST /employees/career/scan-promotions')
  },

  /** Duyệt lên Biết việc 0 sao cho người đang chờ duyệt — BE trả 409 khi người đó không còn chờ. */
  approvePromotion: async (id: string): Promise<void> => {
    if (isMockApiEnabled()) {
      mockSetEmployeeCareer(id, { level: 'biet_viec', stars: 0 })
      return
    }
    await apiClient.post(`/employees/${id}/career/approve-promotion`)
  },

  getCultureClasses: async () => {
    if (isMockApiEnabled()) return []
    const res = await apiClient.get<unknown>('/employees/culture-classes')
    return safeParse(cultureClassesApiSchema, res.data, 'GET /employees/culture-classes').data
  },

  /** Nhân sự vừa làm đủ 3 tháng (30 ngày gần nhất), mới nhất trước. */
  getTenureMilestones: async () => {
    if (isMockApiEnabled()) return { months: 3, windowDays: 30, data: [] }
    const res = await apiClient.get<unknown>('/employees/tenure-milestones')
    return safeParse(tenureMilestonesApiSchema, res.data, 'GET /employees/tenure-milestones')
  },

  deactivate: async (id: string) => {
    if (isMockApiEnabled()) {
      const row = mockDeactivateEmployee(id)
      if (!row) {
        const err = new Error('Not found') as Error & { status?: number }
        err.status = 404
        throw err
      }
      return safeParse(employeeApiSchema, row, `PATCH /employees/${id}/deactivate (mock)`)
    }
    const res = await apiClient.patch<unknown>(`/employees/${id}/deactivate`)
    return safeParse(employeeApiSchema, res.data, `PATCH /employees/${id}/deactivate`)
  },

  update: async (id: string, patch: PatchEmployeeInput) => {
    if (isMockApiEnabled()) {
      const row = mockPatchEmployee(id, patch)
      if (!row) {
        const err = new Error('Not found') as Error & { status?: number }
        err.status = 404
        throw err
      }
      return safeParse(employeeApiSchema, row, `PATCH /employees/${id} (mock)`)
    }
    const res = await apiClient.patch<unknown>(`/employees/${id}`, patch)
    return safeParse(employeeApiSchema, res.data, `PATCH /employees/${id}`)
  },

  // get employee by id
  getEmployeeById: async (id: string) => {
    if (isMockApiEnabled()) {
      const row = getMockEmployeeProfileById(id)
      if (!row) {
        const err = new Error('Not found') as Error & { status?: number }
        err.status = 404
        throw err
      }
      return row
    }
    const res = await apiClient.get<IHrEmployeeProfileState>(`/employees/hr/${id}`)
    return res.data
  },

  getOrderNumber: async (id: string) => {
    if (isMockApiEnabled()) {
      return {
        position: null,
        total: 0,
        scope: null,
        groupName: null,
        reason: 'NO_GROUP',
      } satisfies EmployeeOrderNumber
    }
    const res = await apiClient.get<EmployeeOrderNumber>(`/employees/hr/${id}/order-number`)
    return res.data
  },

  listOrgChanges: async (id: string) => {
    if (isMockApiEnabled()) return [] as EmployeeOrgChange[]
    const res = await apiClient.get<EmployeeOrgChange[]>(`/employees/hr/${id}/org-changes`)
    return res.data
  },

  // update employee by id
  updateEmployeeById: async (id: string, patch: EditEmployeeBody) => {
    if (isMockApiEnabled()) {
      const row = mockUpdateEmployeeProfile(id, patch as Partial<IHrEmployeeProfileState>)
      if (!row) {
        const err = new Error('Not found') as Error & { status?: number }
        err.status = 404
        throw err
      }
      return row
    }
    const res = await apiClient.patch<unknown>(`/employees/hr/${id}`, patch)
    return res.data
  },

  getAttachmentSignedUrl: async (id: string, field: string) => {
    if (isMockApiEnabled()) {
      return { signedUrl: null as string | null }
    }
    const res = await apiClient.get<{ signedUrl: string | null }>(
      `/employees/${id}/attachments/${field}/signed-url`
    )
    return res.data
  },

  uploadAttachment: async (id: string, field: PrivateDocField, file: File) => {
    if (isMockApiEnabled()) {
      return { field, objectPath: `mock/${field}/${file.name}` }
    }
    const body = new FormData()
    body.append('file', file)
    const res = await apiClient.post<{ field: PrivateDocField; objectPath: string }>(
      `/employees/${id}/attachments/${field}`,
      body,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
    return res.data
  },

  getLoginCredential: async (id: string) => {
    if (isMockApiEnabled()) {
      return { username: null as string | null }
    }
    const res = await apiClient.get<{ username: string | null }>(
      `/employees/${id}/login-credential`
    )
    return res.data
  },

  upsertLoginCredential: async (id: string, body: { username: string; password: string }) => {
    if (isMockApiEnabled()) {
      return { username: body.username }
    }
    const res = await apiClient.put<{ username: string }>(`/employees/${id}/login-credential`, body)
    return res.data
  },
}

export type EmployeeEntity = z.infer<typeof employeeApiSchema>
export type EmployeeExportRow = z.infer<typeof employeeExportApiSchema>['data'][number]
