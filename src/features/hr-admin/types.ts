import type { LevelCode } from '@/lib/constants'
import type { Role } from '@/types/auth'
import { ME_USER_PATCH_KEYS } from '../profile/userSelf.types'
import type { EmployeeCardStatusFilter } from './employeeCard'

export type EmployeeListStatus = 'active' | 'inactive' | 'probation' | 'reserved' | 'transferred'

export interface EmployeeFilters {
  page: number
  pageSize: number
  role?: Role
  /** Loc nhieu role (query roles, cach nhau boi dau phay); uu tien hon role don. */
  roles?: string
  status?: EmployeeListStatus
  search?: string
  /** Lọc theo team (Quản lý — UUID team). */
  teamId?: string
  /** Ngày vào làm (1–31) — đi cùng tháng + năm khi lọc theo ngày. */
  startDay?: number
  startMonth?: number
  startYear?: number
  /** Ngày nghỉ việc — cùng cách lọc với ngày vào làm. */
  leaveDay?: number
  leaveMonth?: number
  leaveYear?: number
  birthMonth?: number
  cardStatus?: EmployeeCardStatusFilter
  /** UUID màu thẻ hoặc `'none'` = chưa có màu. */
  cardColorId?: string
  /** UUID dự án đang tham gia hoặc `'none'` = không tham gia dự án nào. */
  projectId?: string
  /** Chức vụ: UUID `employee_positions` cách nhau dấu phẩy, `'none'` = chưa có chức vụ. */
  positionIds?: string
  /** UUID lớp văn hoá đã / đang học hoặc `'none'` = chưa học lớp văn hoá nào. */
  cultureClassId?: string
  level?: LevelCode
  star?: number
  /** `include` = kèm thông tin chờ duyệt lên Biết việc; `only` = chỉ lấy người đang chờ duyệt. */
  pendingPromotion?: 'include' | 'only'
  /** Loại hợp đồng (vd. "Full-time thử việc"); như các trường dưới, `'none'` = chưa cập nhật. */
  teamPosition?: string
  departmentId?: string
  /** Chuyên môn (`job_title`). */
  jobTitle?: string
  /** Trưởng nhóm phụ trách (UUID). */
  teamLeaderId?: string
  gender?: string
  educationLevel?: string
  tenure?: EmployeeTenureRange
}

/** Cấp độ + số sao của một nhân sự; Tập sự luôn 0 sao. */
export type EmployeeCareerPlacement = { level: LevelCode; stars: number }

/** Khoảng thâm niên — khớp BE `parseTenureFilter`. */
export type EmployeeTenureRange = 'lt_3m' | '3_6m' | '6_12m' | '1_3y' | 'gte_3y'

export type EditEmployeeBody = Partial<Record<EmployeePatchKey, string | null>> & {
  extraTeamIds?: string[]
}

export const EMPLOYEE_PATCH_KEYS = [
  ...ME_USER_PATCH_KEYS,
  'startDateWork',
  'employeeCodePrimary',
  'employeeIdentifier',
  'leaveDateWork',
  'employeeCardStatus',
  'employeeCardColorId',
  'teamLeaderUserId',
] as const

export type EmployeePatchKey = (typeof EMPLOYEE_PATCH_KEYS)[number]
