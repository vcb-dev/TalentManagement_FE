import { parseStoredDateToInputValue } from '@/features/profile/profileDateUtils'
import { USER_SELF_FORM_SECTIONS } from '@/features/profile/userSelfFormLayout'
import type { MeUserDisplayKey } from '@/features/profile/userSelf.types'

export type ProfileTabId =
  | 'overview'
  | 'work'
  | 'personal'
  | 'docs'
  /** Giấy tờ hành chính (hợp đồng, quyết định…) do HR tải lên — không có ô thông tin nào. */
  | 'records'
  | 'family'
  | 'other'

export type ProfileSectionId =
  | 'position'
  | 'management'
  | 'codes'
  | 'timeline'
  | 'identity'
  | 'contact'
  | 'address'
  | 'idCard'
  | 'finance'
  | 'emergency'
  | 'family'
  | 'other'

export type ProfileExtraSlot = 'extraTeams' | 'position' | 'orderNumber' | 'employmentStatus'

export type ProfileSlot = MeUserDisplayKey | ProfileExtraSlot

export type ProfileSectionDef = {
  id: ProfileSectionId
  tab: ProfileTabId
  title: string
  slots: ProfileSlot[]
}

export const PROFILE_SECTIONS: ProfileSectionDef[] = [
  {
    id: 'position',
    tab: 'work',
    title: 'Vị trí công việc',
    slots: [
      'divisionId',
      'teamId',
      'jobTitle',
      'position',
      'teamPosition',
      'workplaceBranch',
      'extraTeams',
    ],
  },
  {
    id: 'management',
    tab: 'work',
    title: 'Quản lý & phụ trách',
    slots: ['teamLeaderUserId', 'directManager', 'managerBlockCode'],
  },
  {
    id: 'codes',
    tab: 'work',
    title: 'Mã nhân sự & thẻ',
    slots: [
      'employeeCodePrimary',
      'employeeIdentifier',
      'orderNumber',
      'employeeCardStatus',
      'employeeCardColorId',
    ],
  },
  {
    id: 'timeline',
    tab: 'work',
    title: 'Thời gian làm việc',
    slots: ['startDateWork', 'employmentStatus', 'leaveDateWork'],
  },
  {
    id: 'identity',
    tab: 'personal',
    title: 'Nhân thân',
    slots: [
      'fullNameLegal',
      'displayName',
      'gender',
      'birthDate',
      'ethnicity',
      'religion',
      'maritalStatus',
    ],
  },
  {
    id: 'contact',
    tab: 'personal',
    title: 'Liên hệ',
    slots: ['phonePrimary', 'email', 'facebookUrl'],
  },
  {
    id: 'address',
    tab: 'personal',
    title: 'Địa chỉ & học vấn',
    slots: ['addressCurrent', 'addressHousehold', 'hometownDetail', 'educationLevel', 'schoolName'],
  },
  {
    id: 'idCard',
    tab: 'docs',
    title: 'Căn cước công dân',
    slots: ['identityNumber', 'identityDocumentInfo', 'attachmentIdFront', 'attachmentIdBack'],
  },
  {
    id: 'finance',
    tab: 'docs',
    title: 'Bảo hiểm, ngân hàng & CV',
    slots: ['insuranceBookNumber', 'bankAccountInfo', 'cvAttachmentRef'],
  },
  {
    id: 'emergency',
    tab: 'family',
    title: 'Liên hệ khẩn cấp',
    slots: ['emergencyContact1', 'emergencyContact2'],
  },
  {
    id: 'family',
    tab: 'family',
    title: 'Gia đình',
    slots: ['fatherGuardianContact', 'motherGuardianContact', 'childrenInfo', 'familyNotes'],
  },
  {
    id: 'other',
    tab: 'other',
    title: 'Thông tin khác',
    slots: ['vehicleInfo', 'profileReviewDate', 'policyAcknowledgement', 'notes'],
  },
]

export const WIDE_SLOTS: ReadonlySet<ProfileSlot> = new Set<ProfileSlot>([
  'addressCurrent',
  'addressHousehold',
  'identityDocumentInfo',
  'policyAcknowledgement',
  'notes',
  'familyNotes',
  'extraTeams',
])

const SLOT_LABEL: Record<ProfileExtraSlot, string> = {
  extraTeams: 'Nhóm bổ sung',
  position: 'Chức vụ',
  orderNumber: 'Số thứ tự',
  employmentStatus: 'Tình trạng làm việc',
}

const FIELD_LABEL = new Map<string, string>(
  USER_SELF_FORM_SECTIONS.flatMap((s) => s.fields.map((f) => [f.key, f.label] as const))
)
FIELD_LABEL.set('leaveDateWork', 'Ngày nghỉ việc')

const MULTILINE_KEYS = new Set<string>(
  USER_SELF_FORM_SECTIONS.flatMap((s) => s.fields.filter((f) => f.multiline).map((f) => f.key))
)

export function profileSlotLabel(slot: ProfileSlot): string {
  return (SLOT_LABEL as Record<string, string>)[slot] ?? FIELD_LABEL.get(slot) ?? slot
}

export function isMultilineSlot(slot: ProfileSlot): boolean {
  return MULTILINE_KEYS.has(slot)
}

export function sectionsOfTab(tab: ProfileTabId): ProfileSectionDef[] {
  return PROFILE_SECTIONS.filter((s) => s.tab === tab)
}

export function tabOfSlot(slot: ProfileSlot): ProfileTabId {
  return PROFILE_SECTIONS.find((s) => s.slots.includes(slot))?.tab ?? 'overview'
}

export function sectionOfSlot(slot: ProfileSlot): ProfileSectionId | null {
  return PROFILE_SECTIONS.find((s) => s.slots.includes(slot))?.id ?? null
}

export const PROFILE_TAB_LABEL: Record<ProfileTabId, string> = {
  overview: 'Tổng quan',
  work: 'Công việc',
  personal: 'Cá nhân',
  docs: 'Giấy tờ & tài chính',
  records: 'Hồ sơ hành chính',
  family: 'Gia đình',
  other: 'Khác',
}

export const PROFILE_TAB_ORDER: ProfileTabId[] = [
  'overview',
  'work',
  'personal',
  'docs',
  'records',
  'family',
  'other',
]

export function isBlankValue(v: unknown): boolean {
  if (v == null) return true
  if (Array.isArray(v)) return v.length === 0
  return String(v).trim() === ''
}

function monthsBetween(fromIso: string, to: Date): number | null {
  const from = new Date(`${fromIso}T12:00:00`)
  if (Number.isNaN(from.getTime())) return null
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth())
  if (to.getDate() < from.getDate()) months -= 1
  return months
}

export function formatTenure(startDate: string | null | undefined, now = new Date()): string {
  const iso = parseStoredDateToInputValue(startDate)
  if (!iso) return ''
  const months = monthsBetween(iso, now)
  if (months == null || months < 0) return ''
  if (months === 0) return 'Dưới 1 tháng'
  const y = Math.floor(months / 12)
  const m = months % 12
  return [y > 0 ? `${y} năm` : '', m > 0 ? `${m} tháng` : ''].filter(Boolean).join(' ')
}

export function ageFromBirthDate(
  birthDate: string | null | undefined,
  now = new Date()
): number | null {
  const iso = parseStoredDateToInputValue(birthDate)
  if (!iso) return null
  const months = monthsBetween(iso, now)
  if (months == null || months < 0) return null
  return Math.floor(months / 12)
}
