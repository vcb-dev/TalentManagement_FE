import type { EmployeeEntity } from '@/features/hr-admin/api'
import type { EmployeeCareerPlacement, EmployeeFilters } from '@/features/hr-admin/types'
import type { CreateEmployeeInput, PatchEmployeeInput } from '@/types/api'
import type { MeUserSelf } from '@/features/profile/userSelf.types'
import { HR_DEPARTMENT_IDS, HR_TEAM_OPTIONS } from '@/features/hr-admin/hrOrgOptions'
import { isoDateMatchesMonthYear } from '@/features/hr-admin/employeeListFilters'
import { EMPLOYEE_CARD_FILTER_NONE } from '@/features/hr-admin/employeeCard'

export type CreateEmployeeMeta = {
  initialLevel?: 'tap_su' | 'biet_viec'
}

const DEPT = HR_DEPARTMENT_IDS.khoiKinhDoanh
const DEPT_NAME = 'KH\u1ED0I KINH DOANH'
/** Team demo — LIVESTREAM 1 */
export const MOCK_TEAM_NS01 = '02d0d0d0-0001-4001-8001-000000000301'
/** Team demo — LIVESTREAM 2 */
export const MOCK_TEAM_NS02 = '02d0d0d0-0001-4001-8001-000000000302'

function teamLabelForMock(teamId: string): string {
  return HR_TEAM_OPTIONS.find((t) => t.value === teamId)?.label ?? 'Nh\u00F3m (mock)'
}

function emp(
  p: Omit<
    EmployeeEntity,
    | 'employeeCodePrimary'
    | 'departmentId'
    | 'departmentName'
    | 'teamIds'
    | 'teamNames'
    | 'createdAt'
    | 'updatedAt'
  >,
  teamIds: string[] = [MOCK_TEAM_NS01]
): EmployeeEntity {
  const now = new Date().toISOString()
  return {
    ...p,
    employeeCodePrimary: `305250325${p.id.slice(-2)}`,
    departmentId: DEPT,
    departmentName: DEPT_NAME,
    teamIds,
    teamNames: teamIds.map(teamLabelForMock),
    createdAt: now,
    updatedAt: now,
  }
}

/** Danh sách cố định — có thể chỉnh sửa trong dev. */
let rows: EmployeeEntity[] = [
  emp(
    {
      id: '10000000-0000-4000-8000-000000000001',
      name: 'Nguyễn Thành',
      email: 'n.thanh@vcb.com',
      role: 'MEMBER',
      status: 'ACTIVE',
      currentLevel: 'duoc_viec',
      currentStar: 5,
    },
    [MOCK_TEAM_NS01]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000002',
      name: 'Trần Linh',
      email: 't.linh@vcb.com',
      role: 'MEMBER',
      status: 'ACTIVE',
      currentLevel: 'biet_viec',
      currentStar: 3,
    },
    [MOCK_TEAM_NS02]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Lê Minh',
      email: 'l.minh@vcb.com',
      role: 'MANAGER',
      status: 'ACTIVE',
      currentLevel: 'dong_gop_ket_qua',
      currentStar: 6,
    },
    [MOCK_TEAM_NS01]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000007',
      name: 'Hoàng Kiệt',
      email: 'h.kiet@vcb.com',
      role: 'LEADER',
      status: 'ACTIVE',
      currentLevel: 'duoc_viec',
      currentStar: 4,
    },
    [MOCK_TEAM_NS01]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000004',
      name: 'Phạm Hùng',
      email: 'p.hung@vcb.com',
      role: 'MEMBER',
      status: 'PROBATION',
      currentLevel: 'tap_su',
      currentStar: 0,
    },
    [MOCK_TEAM_NS01]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000005',
      name: 'Ngô An',
      email: 'n.an@vcb.com',
      role: 'MEMBER',
      status: 'RESERVED',
      currentLevel: 'biet_viec',
      currentStar: 2,
    },
    [MOCK_TEAM_NS02]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000006',
      name: 'Vũ Bình',
      email: 'v.binh@vcb.com',
      role: 'MEMBER',
      status: 'INACTIVE',
      currentLevel: 'biet_viec',
      currentStar: 0,
    },
    [MOCK_TEAM_NS01]
  ),
  emp(
    {
      id: '10000000-0000-4000-8000-000000000008',
      name: 'Đỗ Quang',
      email: 'd.quang@vcb.com',
      role: 'MEMBER',
      status: 'TRANSFERRED',
      currentLevel: 'biet_viec',
      currentStar: 2,
    },
    [MOCK_TEAM_NS02]
  ),
]

function statusFilter(f: EmployeeFilters['status']): EmployeeEntity['status'] | undefined {
  if (!f) return undefined
  const map: Record<string, EmployeeEntity['status']> = {
    active: 'ACTIVE',
    inactive: 'INACTIVE',
    probation: 'PROBATION',
    reserved: 'RESERVED',
    transferred: 'TRANSFERRED',
  }
  return map[f]
}

export function getMockEmployees(filters: EmployeeFilters): {
  data: EmployeeEntity[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  statusCounts: {
    ACTIVE: number
    INACTIVE: number
    PROBATION: number
    RESERVED: number
    TRANSFERRED: number
  }
  levelCounts: Record<EmployeeEntity['currentLevel'], number>
} {
  let list = [...rows]
  if (filters.teamId) {
    list = list.filter((e) => e.teamIds.includes(filters.teamId!))
  }
  if (filters.roles?.trim()) {
    const rs = new Set(
      filters.roles
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    )
    list = list.filter((e) => rs.has(e.role))
  } else if (filters.role) {
    list = list.filter((e) => e.role === filters.role)
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase()
    list = list.filter((e) => e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q))
  }
  if (
    filters.startDay !== undefined ||
    filters.startMonth !== undefined ||
    filters.startYear !== undefined
  ) {
    list = list.filter((e) =>
      isoDateMatchesMonthYear(e.startDate, filters.startMonth, filters.startYear, filters.startDay)
    )
  }
  if (
    filters.leaveDay !== undefined ||
    filters.leaveMonth !== undefined ||
    filters.leaveYear !== undefined
  ) {
    list = list.filter((e) =>
      isoDateMatchesMonthYear(e.leaveDate, filters.leaveMonth, filters.leaveYear, filters.leaveDay)
    )
  }
  if (filters.birthMonth !== undefined) {
    list = list.filter((e) => isoDateMatchesMonthYear(e.birthDate, filters.birthMonth))
  }
  if (filters.departmentId) {
    list = list.filter((e) => e.departmentId === filters.departmentId)
  }
  if (filters.teamPosition) {
    list = list.filter((e) => (e.teamPosition ?? 'none') === filters.teamPosition)
  }
  if (filters.cardStatus) {
    const want = filters.cardStatus === EMPLOYEE_CARD_FILTER_NONE ? null : filters.cardStatus
    list = list.filter((e) => (e.employeeCardStatus ?? null) === want)
  }
  if (filters.cardColorId) {
    const want = filters.cardColorId === EMPLOYEE_CARD_FILTER_NONE ? null : filters.cardColorId
    list = list.filter((e) => (e.employeeCardColorId ?? null) === want)
  }
  const statusCounts = { ACTIVE: 0, INACTIVE: 0, PROBATION: 0, RESERVED: 0, TRANSFERRED: 0 }
  for (const e of list) statusCounts[e.status]++
  const st = statusFilter(filters.status)
  if (st) list = list.filter((e) => e.status === st)
  const levelCounts = { tap_su: 0, biet_viec: 0, duoc_viec: 0, dong_gop_ket_qua: 0, tuong: 0 }
  for (const e of list) levelCounts[e.currentLevel]++
  if (filters.level) list = list.filter((e) => e.currentLevel === filters.level)
  // Dữ liệu mẫu không có bài thi / lớp học nên không ai chờ duyệt thăng cấp.
  if (filters.pendingPromotion === 'only') list = []
  if (filters.star !== undefined) list = list.filter((e) => e.currentStar === filters.star)
  const total = list.length
  const pageSize = Math.min(200, Math.max(1, filters.pageSize || 20))
  const requestedPage = Math.max(1, filters.page || 1)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(requestedPage, totalPages)
  const start = (page - 1) * pageSize
  const data = list.slice(start, start + pageSize)
  return { data, total, page, pageSize, totalPages, statusCounts, levelCounts }
}

export function getMockEmployeeById(id: string): EmployeeEntity | undefined {
  return rows.find((e) => e.id === id)
}

export function mockDeactivateEmployee(id: string): EmployeeEntity | undefined {
  const i = rows.findIndex((e) => e.id === id)
  if (i < 0) return undefined
  const now = new Date().toISOString()
  rows[i] = { ...rows[i]!, status: 'INACTIVE', updatedAt: now }
  return rows[i]
}

export function mockSetEmployeeCareer(id: string, placement: EmployeeCareerPlacement): void {
  const i = rows.findIndex((e) => e.id === id)
  if (i < 0) return
  rows[i] = { ...rows[i]!, currentLevel: placement.level, currentStar: placement.stars }
}

export function mockPatchEmployee(
  id: string,
  patch: PatchEmployeeInput
): EmployeeEntity | undefined {
  const i = rows.findIndex((e) => e.id === id)
  if (i < 0) return undefined
  const now = new Date().toISOString()
  const cur = rows[i]!
  const next: EmployeeEntity = { ...cur, updatedAt: now }
  if (patch.name !== undefined) next.name = patch.name.trim()
  if (patch.email !== undefined) next.email = patch.email.trim()
  if (patch.role !== undefined) next.role = patch.role
  if (patch.departmentId !== undefined) {
    next.departmentId = patch.departmentId
    next.departmentName = DEPT_NAME
  }
  if (patch.teamId !== undefined) {
    next.teamIds = [patch.teamId, ...cur.teamIds.slice(1)]
    next.teamNames = next.teamIds.map(teamLabelForMock)
  }
  if (patch.extraTeamIds !== undefined) {
    const primary = next.teamIds[0] ?? MOCK_TEAM_NS01
    next.teamIds = [primary, ...patch.extraTeamIds.filter((id) => id !== primary)]
    next.teamNames = next.teamIds.map(teamLabelForMock)
  }
  if (patch.status !== undefined) next.status = patch.status
  if (patch.phone !== undefined) next.phone = patch.phone.trim() || null
  if (patch.birthDate !== undefined) next.birthDate = patch.birthDate.trim() || null
  if (patch.directManager !== undefined) next.directManager = patch.directManager?.trim() || null
  if (patch.startDate !== undefined) next.startDate = patch.startDate.trim() || null
  if (patch.currentLevel !== undefined) next.currentLevel = patch.currentLevel
  rows[i] = next
  return next
}

/** Hồ sơ đầy đủ (`GET/PATCH /employees/hr/:id`) — chỉ lưu phần đã chỉnh sửa, phần còn lại suy ra từ `rows`. */
const profileOverrides = new Map<string, Partial<MeUserSelf>>()

function buildMockProfile(e: EmployeeEntity): MeUserSelf {
  return {
    role: e.role,
    id: e.id,
    larkRecordId: `mock-${e.id}`,
    email: e.email,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    lastSyncedAt: e.updatedAt,
    startDateWork: e.startDate ?? null,
    leaveDateWork: null,
    employmentStatus: e.status,
    fullNameLegal: e.name,
    displayName: e.name,
    employeeCodePrimary: e.employeeCodePrimary ?? null,
    employeeCodeSecondary: null,
    contractType: e.role,
    jobTitle: null,
    teamGroup: e.teamNames?.[0] ?? null,
    departmentName: e.departmentName ?? null,
    divisionId: e.departmentId || null,
    teamId: e.teamIds[0] ?? null,
    extraTeamIds: e.teamIds.slice(1),
    teamIds: e.teamIds,
    directManager: e.directManager ?? null,
    portraitRef: e.avatarUrl ?? null,
    gender: null,
    birthDate: e.birthDate ?? null,
    phonePrimary: e.phone ?? null,
    phoneSecondary: null,
    workplaceBranch: null,
    educationLevel: null,
    addressCurrent: null,
    addressHousehold: null,
    identityDocumentInfo: null,
    identityNumber: null,
    employeeIdentifier: null,
    employeeCardStatus: null,
    employeeCardColorId: null,
    maritalStatus: null,
    childrenInfo: null,
    emergencyContact1: null,
    emergencyContact2: null,
    schoolName: null,
    bankAccountInfo: null,
    vehicleInfo: null,
    hometownDetail: null,
    ethnicity: null,
    religion: null,
    familyNotes: null,
    fatherGuardianContact: null,
    motherGuardianContact: null,
    attachmentIdFront: null,
    attachmentIdBack: null,
    policyAcknowledgement: null,
    teamLeaderUserId: null,
    facebookUrl: null,
    socialNickname: null,
    profileReviewDate: null,
    cvAttachmentRef: null,
    notes: null,
    teamPosition: null,
    currentLearningClassName: null,
    insuranceBookNumber: null,
    managerBlockCode: null,
  }
}

export function getMockEmployeeProfileById(id: string): MeUserSelf | undefined {
  const e = getMockEmployeeById(id)
  if (!e) return undefined
  return { ...buildMockProfile(e), ...profileOverrides.get(id) }
}

/** `GET /employees/export` (mock) — cùng bộ lọc với danh sách, không phân trang. */
export function getMockEmployeesExport(filters: Omit<EmployeeFilters, 'page' | 'pageSize'>) {
  const { data } = getMockEmployees({ ...filters, page: 1, pageSize: Number.MAX_SAFE_INTEGER })
  return {
    data: data.map((e) => {
      const p = getMockEmployeeProfileById(e.id)
      return {
        id: e.id,
        employeeIdentifier: p?.employeeIdentifier ?? null,
        name: e.name,
        birthDate: e.birthDate ?? null,
        birthPlace: p?.hometownDetail ?? null,
        addressHousehold: p?.addressHousehold ?? null,
        addressCurrent: p?.addressCurrent ?? null,
        identityDocument: p?.identityDocumentInfo ?? p?.identityNumber ?? null,
        educationLevel: p?.educationLevel ?? null,
        phone: e.phone ?? null,
        teamNames: e.teamNames ?? [],
        projectNames: [],
        jobTitle: p?.jobTitle ?? null,
        startDate: e.startDate ?? null,
      }
    }),
  }
}

export function mockUpdateEmployeeProfile(
  id: string,
  patch: Partial<MeUserSelf>
): MeUserSelf | undefined {
  const e = getMockEmployeeById(id)
  if (!e) return undefined
  const next: Partial<MeUserSelf> = {
    ...profileOverrides.get(id),
    ...patch,
    updatedAt: new Date().toISOString(),
  }
  profileOverrides.set(id, next)
  return { ...buildMockProfile(e), ...next }
}

export function mockCreateEmployee(
  input: CreateEmployeeInput,
  meta?: CreateEmployeeMeta
): EmployeeEntity {
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  const teamIds = input.teamId
    ? [input.teamId, ...(input.extraTeamIds ?? []).filter((id) => id !== input.teamId)]
    : []
  const row: EmployeeEntity = {
    id,
    employeeCodePrimary:
      input.employeeCodePrimary || `305250325${String(rows.length + 1).padStart(2, '0')}`,
    name: input.name,
    email: input.email,
    role: input.role,
    status: 'ACTIVE',
    departmentId: input.departmentId,
    departmentName: 'Phòng ban (mock)',
    teamIds,
    teamNames: teamIds.map(teamLabelForMock),
    currentLevel: meta?.initialLevel ?? 'tap_su',
    currentStar: 0,
    phone: input.phone?.trim() || null,
    birthDate: input.birthDate?.trim() || null,
    startDate: input.startDate?.trim() || null,
    createdAt: now,
    updatedAt: now,
  }
  rows = [row, ...rows]
  return row
}
