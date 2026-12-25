import type { EmployeeEntity } from '@/features/hr-admin/api'
import { extraTeamIdsEqual } from '@/features/hr-admin/components/EmployeeExtraTeamsField'
import {
  directManagerIdToStoredName,
  resolveDirectManagerFormValue,
} from '@/features/hr-admin/directManagerOptions'
import { TEAM_LEADER_NONE } from '@/features/hr-admin/teamLeaderOptions'
import {
  EMPLOYEE_PATCH_KEYS,
  type EditEmployeeBody,
  type EmployeePatchKey,
} from '@/features/hr-admin/types'
import {
  PROFILE_SECTIONS,
  type ProfileSectionId,
} from '@/features/profile/components/ProfileLayout/profileLayoutConfig'
import { parseStoredDateToInputValue } from '@/features/profile/profileDateUtils'
import type { MeUserSelf } from '@/features/profile/userSelf.types'
import { isDateFormField } from '@/features/profile/userSelfFormLayout'
import type { Role } from '@/types/auth'

type ManagerRef = Pick<EmployeeEntity, 'id' | 'name'>

export type EmployeeProfileEdit = Record<EmployeePatchKey, string> & { extraTeamIds: string[] }

/** Tải lên qua endpoint riêng — không gửi trong PATCH để khỏi ghi đè file vừa tải bằng giá trị cũ. */
const UPLOAD_MANAGED_KEYS: ReadonlySet<EmployeePatchKey> = new Set([
  'portraitRef',
  'attachmentIdFront',
  'attachmentIdBack',
  'cvAttachmentRef',
])

/** Giá trị đang lưu, ở dạng chuỗi mà ô nhập trên form dùng. */
export function storedFormValue(employee: MeUserSelf, key: EmployeePatchKey): string {
  const value = employee[key]
  if (isDateFormField(key)) return parseStoredDateToInputValue(value)
  return value == null ? '' : String(value)
}

export function storedExtraTeamIds(employee: MeUserSelf): string[] {
  return employee.extraTeamIds ?? employee.teamIds?.slice(1) ?? []
}

/**
 * Chỉ gửi ô đã đổi trong mục đang sửa. BE từ chối cả lần lưu khi một đầu vào sinh mã nhân viên
 * (nhóm, mã khối…) bị gửi rỗng, nên gửi kèm ô đang trống của mục khác sẽ làm các mục khoá lẫn nhau.
 */
export function buildEmployeeProfilePatch(params: {
  sectionId: ProfileSectionId
  edit: EmployeeProfileEdit
  employee: MeUserSelf
  managers: ManagerRef[]
  /** Vai trò sau khi lưu — BE dựa vào đây để cho phép bỏ trống nhóm (Quản lý / BOD). */
  targetRole: Role
}): EditEmployeeBody {
  const { sectionId, edit, employee, managers, targetRole } = params
  const slots = new Set<string>(PROFILE_SECTIONS.find((s) => s.id === sectionId)?.slots)
  const body: EditEmployeeBody = {}

  for (const key of EMPLOYEE_PATCH_KEYS) {
    if (!slots.has(key) || UPLOAD_MANAGED_KEYS.has(key)) continue

    if (key === 'directManager') {
      const next = resolveDirectManagerFormValue(edit.directManager, managers)
      if (next === resolveDirectManagerFormValue(employee.directManager, managers)) continue
      body.directManager = directManagerIdToStoredName(next, managers)
      continue
    }

    const raw = (edit[key] ?? '').trim()
    const next = key === 'teamLeaderUserId' && raw === TEAM_LEADER_NONE ? '' : raw
    if (next === storedFormValue(employee, key).trim()) continue
    body[key] = next === '' ? null : next
  }

  if (
    slots.has('extraTeams') &&
    !extraTeamIdsEqual(edit.extraTeamIds, storedExtraTeamIds(employee))
  ) {
    body.extraTeamIds = edit.extraTeamIds
  }
  if ('teamId' in body) body.role = targetRole
  return body
}
