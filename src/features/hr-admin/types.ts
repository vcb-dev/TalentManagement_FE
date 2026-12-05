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
}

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
