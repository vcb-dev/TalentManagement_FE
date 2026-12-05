import type { EmployeeCardColorSummary, EmployeeCardStatus } from '@/features/hr-admin/employeeCard'

export type TeamLeaderSummary = {
  id: string
  fullNameLegal: string | null
  email: string | null
}

/** Một dòng `GET /me/team-leader-options` — cùng field `EmployeeEntity` mà dropdown HR dùng. */
export type TeamLeaderOption = {
  id: string
  name: string
  employeeIdentifier: string | null
  teamNames: string[]
}

/** Khớp JSON `GET /me/user` (bảng `users`, không có raw_data). */
export interface MeUserSelf {
  role: string | null
  id: string
  larkRecordId: string
  email: string | null
  createdAt: string
  updatedAt: string
  lastSyncedAt: string | null
  startDateWork: string | null
  /** Chỉ HR sửa. */
  leaveDateWork: string | null
  employmentStatus: string | null
  fullNameLegal: string | null
  displayName: string | null
  employeeCodePrimary: string | null
  /** Chỉ HR sửa. */
  employeeIdentifier: string | null
  employeeCodeSecondary: string | null
  contractType: string | null
  jobTitle: string | null
  teamGroup: string | null
  departmentName: string | null
  divisionId: string | null
  teamId: string | null
  /** Nhóm bổ sung (ngoài teamId theo phòng ban). */
  extraTeamIds?: string[]
  /** Primary + extras — computed từ BE. */
  teamIds?: string[]
  directManager: string | null
  portraitRef: string | null
  gender: string | null
  birthDate: string | null
  phonePrimary: string | null
  phoneSecondary: string | null
  workplaceBranch: string | null
  educationLevel: string | null
  addressCurrent: string | null
  addressHousehold: string | null
  identityDocumentInfo: string | null
  /** Chỉ HR sửa. */
  identityNumber: string | null
  maritalStatus: string | null
  childrenInfo: string | null
  emergencyContact1: string | null
  emergencyContact2: string | null
  schoolName: string | null
  bankAccountInfo: string | null
  vehicleInfo: string | null
  hometownDetail: string | null
  ethnicity: string | null
  religion: string | null
  familyNotes: string | null
  fatherGuardianContact: string | null
  motherGuardianContact: string | null
  attachmentIdFront: string | null
  attachmentIdBack: string | null
  policyAcknowledgement: string | null
  /** Id user có vai trò LEADER — HR và chính nhân sự đều sửa được. */
  teamLeaderUserId: string | null
  /** BE kèm theo để hiển thị tên trưởng nhóm quản lý trực tiếp. */
  teamLeader?: TeamLeaderSummary | null
  facebookUrl: string | null
  socialNickname: string | null
  profileReviewDate: string | null
  cvAttachmentRef: string | null
  notes: string | null
  teamPosition: string | null
  currentLearningClassName: string | null
  insuranceBookNumber: string | null
  managerBlockCode: string | null
  /** Chỉ HR sửa. Trống = chưa cập nhật. */
  employeeCardStatus: EmployeeCardStatus | null
  /** Chỉ HR sửa — id trong danh mục màu thẻ. */
  employeeCardColorId: string | null
  /** BE kèm theo để hiển thị tên + mã màu (cả màu đã ẩn). */
  employeeCardColor?: EmployeeCardColorSummary | null
  /** Chức vụ (`employee_positions.id`) — chỉ có ở API hồ sơ HR; đổi qua PATCH /employees/:id. */
  positionId?: string | null
}

/** Khớp `USER_SELF_PATCH_KEYS` trên BE. */
export const ME_USER_PATCH_KEYS = [
  'email',
  'role',
  'fullNameLegal',
  'displayName',
  'contractType',
  'jobTitle',
  'directManager',
  'portraitRef',
  'gender',
  'birthDate',
  'phonePrimary',
  'workplaceBranch',
  'educationLevel',
  'addressCurrent',
  'addressHousehold',
  'identityDocumentInfo',
  'identityNumber',
  'maritalStatus',
  'childrenInfo',
  'emergencyContact1',
  'emergencyContact2',
  'schoolName',
  'bankAccountInfo',
  'vehicleInfo',
  'hometownDetail',
  'ethnicity',
  'religion',
  'familyNotes',
  'fatherGuardianContact',
  'motherGuardianContact',
  'attachmentIdFront',
  'attachmentIdBack',
  'policyAcknowledgement',
  'facebookUrl',
  'profileReviewDate',
  'cvAttachmentRef',
  'notes',
  'divisionId',
  'teamId',
  'teamPosition',
  'insuranceBookNumber',
  'managerBlockCode',
] as const

export type MeUserPatchKey = (typeof ME_USER_PATCH_KEYS)[number]

export type MeUserDisplayKey = Exclude<
  keyof MeUserSelf,
  | 'id'
  | 'larkRecordId'
  | 'createdAt'
  | 'updatedAt'
  | 'lastSyncedAt'
  | 'employeeCardColor'
  | 'teamLeader'
>
