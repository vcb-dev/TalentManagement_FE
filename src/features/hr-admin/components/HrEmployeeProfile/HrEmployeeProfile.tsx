import { FormProvider, useForm, useWatch, type Control } from 'react-hook-form'

import type { EmployeeEntity } from '@/features/hr-admin/api'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  DateController,
  InputController,
  SelectController,
  TextareaController,
} from '@/components/ui/form-controllers'
import { SelectGroup, SelectItem, SelectLabel } from '@/components/ui/select'
import { organizationApi } from '@/features/organization/api'
import { profileApi } from '@/features/profile/api'
import {
  PROFILE_TAB_LABEL,
  PROFILE_TAB_ORDER,
  ProfileItemLabel,
  ProfileMissingBanner,
  ProfilePageFrame,
  ProfilePageHeader,
  ProfilePersonalSummaryCard,
  ProfileSectionCard,
  ProfileSummaryRail,
  ProfileTabBar,
  WIDE_SLOTS,
  ageFromBirthDate,
  formatTenure,
  isBlankValue,
  isMultilineSlot,
  profileCardClass,
  profileSlotLabel,
  sectionsOfTab,
  tabOfSlot,
  type ProfileFieldItem,
  type ProfileSectionDef,
  type ProfileSectionId,
  type ProfileSlot,
  type ProfileTabId,
  type ProfileTone,
} from '@/features/profile/components/ProfileLayout'
import { useUploadMePortrait } from '@/features/profile/hooks'
import { requiredProfileFields } from '@/features/profile/profileCompleteness'
import {
  formatUserDateForReadonlyDisplay,
  parseStoredDateToInputValue,
} from '@/features/profile/profileDateUtils'
import { type MeUserDisplayKey, type MeUserSelf } from '@/features/profile/userSelf.types'
import {
  employeeCodeInputRequiredMessage,
  isDateFormField,
  isEmployeeCodeInputField,
  roleMayHaveNoTeam,
  USER_SELF_FORM_SECTIONS,
  type UserSelfFieldSpec,
} from '@/features/profile/userSelfFormLayout'
import { usePermission } from '@/hooks/usePermission'
import { EmployeeDocumentsPanel } from '@/features/hr-documents/components/EmployeeDocumentsPanel'
import { getApiErrorMessage } from '@/lib/axios'
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl'
import { ROLE_LABEL_VI } from '@/lib/roleLabels'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import type { PatchEmployeeInput } from '@/types/api'
import type { Role } from '@/types/auth'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  BriefcaseBusiness,
  Building2,
  Cake,
  CalendarDays,
  ChevronRight,
  Hash,
  IdCard,
  Mail,
  Phone,
  UserCheck,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  buildDirectManagerSelectOptions,
  directManagerIdToStoredName,
  resolveDirectManagerFormValue,
  type DirectManagerOption,
} from '../../directManagerOptions'
import {
  useAnyActionPending,
  useDeactivateEmployee,
  useDirectManagerOptions,
  useEmployee,
  useTeamLeaderOptions,
  useUpdateEmployee,
  useUpdateEmployeeById,
} from '../../hooks'
import {
  buildTeamLeaderOptionGroups,
  TEAM_LEADER_NONE,
  type TeamLeaderOptionGroup,
} from '../../teamLeaderOptions'
import {
  IDENTITY_NUMBER_MESSAGE,
  IDENTITY_NUMBER_PATTERN,
  compactIdentityNumber,
} from '../../schemas'
import { teamPositionOptions } from '../../teamPositionOptions'
import { EMPLOYEE_PATCH_KEYS, type EditEmployeeBody, type EmployeePatchKey } from '../../types'
import {
  EMPLOYEE_CARD_STATUSES,
  EMPLOYEE_CARD_STATUS_LABEL,
  employeeCardStatusLabel,
} from '../../employeeCard'
import { EmployeeCardColorField } from '../EmployeeCard'
import { EmployeePositionField } from '../EmployeePosition'
import { positionDisplayName } from '../../employeePosition'
import { useEmployeePositions } from '../../employeePositionHooks'
import { EmployeeExtraTeamsField, extraTeamIdsEqual } from '../EmployeeExtraTeamsField'
import { EmployeeProjectsCard } from '../EmployeeProjects'
import { EmployeeChecklistsCard } from '@/features/checklist/components/EmployeeChecklistsCard'
import { EmployeeOrderNumberField } from './EmployeeOrderNumberField'
import { CvUploadField } from '../CvAttachmentField'
import { IdCardPhotoUploadField } from '../IdCardPhotoField'
import { LoginEmailHint } from '../LoginEmailHint'
import { LOGIN_EMAIL_FORMAT } from '../../loginEmail'
import { levelPillText, statusLabelVi } from '../HrEmployeeList/employeeListUtils'
import { EmployeeLoginCredentialCard } from './EmployeeLoginCredentialCard'
import { OrgChangeHistory } from './OrgChangeHistory'
import {
  FieldLabel,
  fieldControlClass,
  inputEditable,
  profileLabelClass,
} from './profileFormLayout'
export interface HrEmployeeProfileProps {
  employee: IHrEmployeeProfileState
  /** Mặc định mở tab khi vào từ URL `?mode=edit`. */
  initialTab?: ProfileTabId
}
export type IHrEmployeeProfileState = MeUserSelf

type EmploymentStatusUi = 'working' | 'resigned' | 'transferred'

const EMPLOYMENT_STATUS_OPTIONS: { value: EmploymentStatusUi; label: string }[] = [
  { value: 'working', label: 'Đang làm việc' },
  { value: 'transferred', label: 'Điều chuyển' },
  { value: 'resigned', label: 'Đã nghỉ' },
]

/** `role` được khai báo `string` (khớp `EmployeePatchKey`) — BE bỏ qua field này ở PATCH hr/:id.
 * Role đổi theo chức vụ: `positionId` gửi qua `useUpdateEmployee` (PATCH /employees/:id), xem `onSaveProfile`. */
type EditRecord = Record<EmployeePatchKey, string> & {
  extraTeamIds: string[]
  employmentStatusUi: EmploymentStatusUi
  /** Chức vụ — '' = chưa có (dữ liệu cũ). */
  positionId: string
}

/** Tải lên qua endpoint riêng — không gửi trong PATCH để khỏi ghi đè file vừa tải bằng giá trị cũ. */
const UPLOAD_MANAGED_KEYS: ReadonlySet<EmployeePatchKey> = new Set([
  'portraitRef',
  'attachmentIdFront',
  'attachmentIdBack',
  'cvAttachmentRef',
])

/** Field chỉ HR thấy (ngày nghỉ việc) chèn vào layout dùng chung với "Hồ sơ của tôi". */
const HR_FORM_SECTIONS = USER_SELF_FORM_SECTIONS.map((section) => ({
  ...section,
  fields: section.fields.flatMap((field): UserSelfFieldSpec[] =>
    field.key === 'startDateWork'
      ? [field, { key: 'leaveDateWork', label: 'Ngày nghỉ việc' }]
      : [field]
  ),
}))

const HR_FIELD_SPEC = new Map<string, UserSelfFieldSpec>(
  HR_FORM_SECTIONS.flatMap((s) => s.fields.map((f) => [f.key, f] as const))
)

const DATE_DISPLAY_KEYS: ReadonlySet<MeUserDisplayKey> = new Set<MeUserDisplayKey>([
  'startDateWork',
  'leaveDateWork',
  'birthDate',
  'profileReviewDate',
])

const SECTION_NOTE: Partial<Record<ProfileSectionId, string>> = {
  position: 'Đổi phòng ban, nhóm hoặc vị trí chuyên môn sẽ được ghi vào lịch sử thay đổi tổ chức.',
  timeline:
    'Chọn "Đã nghỉ" sẽ vô hiệu hoá tài khoản sau khi lưu. Bấm × ở Ngày nghỉ việc để xoá ngày nghỉ; ' +
    'chuyển về "Đang làm việc" thì ngày nghỉ đã qua cũng tự được xoá.',
}

const STATUS_TONE: Record<EmployeeEntity['status'], ProfileTone> = {
  ACTIVE: 'success',
  PROBATION: 'warning',
  RESERVED: 'warning',
  TRANSFERRED: 'info',
  INACTIVE: 'neutral',
}

function emptyEditRecord(): EditRecord {
  return {
    ...(Object.fromEntries(EMPLOYEE_PATCH_KEYS.map((k) => [k, ''])) as Record<
      EmployeePatchKey,
      string
    >),
    extraTeamIds: [],
    employmentStatusUi: 'working',
    positionId: '',
  }
}

function resolveEmploymentStatusUi(
  employee: IHrEmployeeProfileState,
  summaryStatus?: EmployeeEntity['status']
): EmploymentStatusUi {
  if (summaryStatus) {
    if (summaryStatus === 'INACTIVE') return 'resigned'
    if (summaryStatus === 'TRANSFERRED') return 'transferred'
    return 'working'
  }
  if (isEmploymentTransferred(employee.employmentStatus)) return 'transferred'
  if (isEmploymentInactive(employee.employmentStatus)) return 'resigned'
  return 'working'
}

function canManageEmploymentStatusRole(role: string | null | undefined): boolean {
  return role === 'MANAGER' || role === 'HR'
}

function foldEmploymentStatusText(employmentStatus: string | null | undefined): string {
  return (employmentStatus ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

function isEmploymentInactive(employmentStatus: string | null | undefined): boolean {
  const raw = (employmentStatus ?? '').trim()
  if (!raw) return false
  const upper = raw.toUpperCase()
  if (upper === 'INACTIVE' || upper === 'TERMINATED') return true
  return /thoi viec|nghi viec|da nghi|inactive|ngung hoat dong|sa thai/.test(
    foldEmploymentStatusText(raw)
  )
}

function isEmploymentTransferred(employmentStatus: string | null | undefined): boolean {
  const raw = (employmentStatus ?? '').trim()
  if (!raw) return false
  if (raw.toUpperCase() === 'TRANSFERRED') return true
  return /dieu chuyen|transferred/.test(foldEmploymentStatusText(raw))
}

function EmploymentStatusField({ control }: { control: Control<EditRecord> }) {
  return (
    <SelectController
      control={control}
      name="employmentStatusUi"
      label="Tình trạng làm việc"
      placeholder="Chọn tình trạng"
      className="space-y-1.5"
      labelClassName={profileLabelClass}
      triggerClassName={cn(fieldControlClass, inputEditable)}
      customLabel={<FieldLabel>Tình trạng làm việc</FieldLabel>}
    >
      {EMPLOYMENT_STATUS_OPTIONS.map((o) => (
        <SelectItem key={o.value} value={o.value}>
          {o.label}
        </SelectItem>
      ))}
    </SelectController>
  )
}

const Form = FormProvider

function userToEdit(
  u: IHrEmployeeProfileState,
  managers: Pick<EmployeeEntity, 'id' | 'name'>[] = []
): EditRecord {
  const r = emptyEditRecord()
  for (const k of EMPLOYEE_PATCH_KEYS) {
    if (isDateFormField(k)) {
      r[k] = parseStoredDateToInputValue(u[k])
    } else {
      r[k] = u[k] == null ? '' : String(u[k])
    }
  }
  if (!r.displayName && u.fullNameLegal) {
    r.displayName = u.fullNameLegal
  }
  const resolvedManager = resolveDirectManagerFormValue(u.directManager, managers)
  r.directManager = resolvedManager === '__none' ? '' : resolvedManager
  r.extraTeamIds = u.extraTeamIds ?? u.teamIds?.slice(1) ?? []
  r.employmentStatusUi = resolveEmploymentStatusUi(u)
  r.role = toDisplayRole(u.role)
  r.positionId = u.positionId ?? ''
  return r
}

function toDisplayRole(role: string | null | undefined): Role {
  const value = role ?? 'MEMBER'
  if (value in ROLE_LABEL_VI) return value as Role
  return 'MEMBER'
}

function toPatch(
  edit: EditRecord,
  original: IHrEmployeeProfileState,
  managers: Pick<EmployeeEntity, 'id' | 'name'>[]
): EditEmployeeBody {
  const nz = (s: string) => (s.trim() === '' ? null : s.trim())
  const body = {} as EditEmployeeBody
  for (const k of EMPLOYEE_PATCH_KEYS) {
    if (UPLOAD_MANAGED_KEYS.has(k)) continue
    body[k] =
      k === 'directManager'
        ? directManagerIdToStoredName(edit.directManager, managers)
        : k === 'teamLeaderUserId' && edit[k] === TEAM_LEADER_NONE
          ? null
          : nz(edit[k] ?? '')
  }
  const origExtras = original.extraTeamIds ?? original.teamIds?.slice(1) ?? []
  if (!extraTeamIdsEqual(edit.extraTeamIds ?? [], origExtras)) {
    body.extraTeamIds = edit.extraTeamIds ?? []
  }
  return body
}

function employeeCodeInputRules(required: boolean, label: string) {
  if (!required) return undefined
  return {
    validate: (v: unknown) =>
      String(v ?? '').trim() !== '' || employeeCodeInputRequiredMessage(label),
  }
}

/** Chỉ chặn khi HR đổi sang email sai định dạng — email cũ hỏng mà không đổi vẫn lưu được. */
function LoginEmailField({
  control,
  label,
  originalEmail,
}: {
  control: Control<EditRecord>
  label: string
  originalEmail: string | null
}) {
  const email = useWatch({ control, name: 'email' })
  return (
    <div className="space-y-1.5">
      <InputController
        control={control}
        name="email"
        label={label}
        type="email"
        autoComplete="off"
        rules={{
          validate: (v) => {
            const next = String(v ?? '').trim()
            if (next === (originalEmail ?? '').trim()) return true
            if (!next) return 'Email đăng nhập không được để trống'
            return LOGIN_EMAIL_FORMAT.test(next) || 'Email không đúng định dạng'
          },
        }}
        className="space-y-1.5"
        labelClassName={profileLabelClass}
        inputClassName={cn(fieldControlClass, inputEditable)}
        customLabel={<FieldLabel>{label}</FieldLabel>}
      />
      <LoginEmailHint email={email} />
    </div>
  )
}

type EditorCtx = {
  employee: IHrEmployeeProfileState
  control: Control<EditRecord>
  divisions: Array<{ id: string; name: string }>
  teams: Array<{ id: string; name: string }>
  jobTitles: Array<{ value: string; label: string }>
  directManagerOptions: DirectManagerOption[]
  teamLeaderGroups: TeamLeaderOptionGroup[]
  canManageCardColors: boolean
  teamOptional: boolean
}

const controlClass = cn(fieldControlClass, inputEditable)
/** Select người (tên + chức vụ): giữ 1 dòng, cắt "…" khi hẹp. */
const personSelectClass = cn(
  controlClass,
  'gap-2 [&>span]:min-w-0 [&>span]:truncate [&>span]:text-left'
)

function renderEditor(field: UserSelfFieldSpec, ctx: EditorCtx) {
  const {
    employee,
    control,
    divisions,
    teams,
    jobTitles,
    directManagerOptions,
    teamLeaderGroups,
    canManageCardColors,
    teamOptional,
  } = ctx

  const required = isEmployeeCodeInputField(field.key) && !(field.key === 'teamId' && teamOptional)
  const requiredRules = employeeCodeInputRules(required, field.label)
  const key = field.key as EmployeePatchKey
  const common = {
    label: field.label,
    className: 'space-y-1.5',
    labelClassName: profileLabelClass,
  }

  if (field.key === 'directManager') {
    return (
      <SelectController
        {...common}
        control={control}
        name="directManager"
        placeholder="Chọn quản lý cấp trên"
        triggerClassName={personSelectClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      >
        <SelectItem value="__none">Chưa chọn</SelectItem>
        {directManagerOptions.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectController>
    )
  }

  if (field.kind === 'team-leader-select') {
    return (
      <SelectController
        {...common}
        control={control}
        name="teamLeaderUserId"
        placeholder="Chọn trưởng nhóm quản lý trực tiếp"
        triggerClassName={personSelectClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      >
        <SelectItem value={TEAM_LEADER_NONE}>Chưa chọn</SelectItem>
        {teamLeaderGroups.map((g) => (
          <SelectGroup key={g.label}>
            <SelectLabel className="text-xs text-muted-foreground">{g.label}</SelectLabel>
            {g.options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectController>
    )
  }

  if (field.key === 'email') {
    return <LoginEmailField control={control} label={field.label} originalEmail={employee.email} />
  }

  if (field.key === 'identityNumber') {
    return (
      <InputController
        {...common}
        control={control}
        name="identityNumber"
        rules={{
          validate: (v) => {
            const compact = compactIdentityNumber(String(v ?? ''))
            return !compact || IDENTITY_NUMBER_PATTERN.test(compact) || IDENTITY_NUMBER_MESSAGE
          },
        }}
        inputMode="numeric"
        autoComplete="off"
        placeholder="12 chữ số trên CCCD"
        inputClassName={controlClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      />
    )
  }

  if (field.key === 'teamPosition') {
    return (
      <SelectController
        {...common}
        control={control}
        name="teamPosition"
        placeholder="Chọn loại hợp đồng / vị trí"
        triggerClassName={controlClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      >
        {teamPositionOptions.map((j) => (
          <SelectItem key={j.value} value={j.value}>
            {j.label}
          </SelectItem>
        ))}
      </SelectController>
    )
  }

  if (field.kind === 'card-status-select') {
    return (
      <SelectController
        {...common}
        control={control}
        name={key}
        placeholder="Chọn tình trạng cấp thẻ"
        triggerClassName={controlClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      >
        <SelectItem value="__none">Chưa cập nhật</SelectItem>
        {EMPLOYEE_CARD_STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {EMPLOYEE_CARD_STATUS_LABEL[s]}
          </SelectItem>
        ))}
      </SelectController>
    )
  }

  if (field.kind === 'card-color-select') {
    return (
      <EmployeeCardColorField
        control={control}
        name={key}
        label={field.label}
        savedColor={employee.employeeCardColor}
        canManage={canManageCardColors}
      />
    )
  }

  if (field.kind === 'division-select') {
    return (
      <SelectController
        {...common}
        control={control}
        name={key}
        placeholder="Chọn phòng ban"
        triggerClassName={controlClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      >
        <SelectItem value="__none">Chưa chọn</SelectItem>
        {divisions.map((d) => (
          <SelectItem key={d.id} value={d.id}>
            {d.name}
          </SelectItem>
        ))}
      </SelectController>
    )
  }

  if (field.kind === 'team-select') {
    return (
      <SelectController
        {...common}
        control={control}
        name={key}
        rules={requiredRules}
        placeholder="Chọn nhóm"
        triggerClassName={controlClass}
        customLabel={<FieldLabel required={required}>{field.label}</FieldLabel>}
      >
        <SelectItem value="__none">Chưa chọn</SelectItem>
        {teams.map((team) => (
          <SelectItem key={team.id} value={team.id}>
            {team.name}
          </SelectItem>
        ))}
      </SelectController>
    )
  }

  if (field.kind === 'job-title-select') {
    return (
      <SelectController
        {...common}
        control={control}
        name={key}
        placeholder="Chọn vị trí chuyên môn"
        triggerClassName={controlClass}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      >
        {jobTitles.map((j) => (
          <SelectItem key={j.value} value={j.value}>
            {j.label}
          </SelectItem>
        ))}
      </SelectController>
    )
  }

  if (isDateFormField(field.key)) {
    const isLeaveDate = field.key === 'leaveDateWork'
    return (
      <DateController
        {...common}
        control={control}
        name={key}
        rules={requiredRules}
        datePickerClassName={cn(controlClass, '[color-scheme:light]')}
        customLabel={<FieldLabel required={required}>{field.label}</FieldLabel>}
        placeholder={isLeaveDate ? 'Chưa có ngày nghỉ' : undefined}
        clearable={isLeaveDate}
        clearLabel={isLeaveDate ? 'Xoá ngày nghỉ việc' : undefined}
      />
    )
  }

  if (field.multiline) {
    return (
      <TextareaController
        {...common}
        control={control}
        name={key}
        textareaClassName={cn(
          'min-h-[80px] w-full resize-y rounded-lg border px-3 py-2 text-sm leading-relaxed outline-none transition-all',
          inputEditable
        )}
        customLabel={<FieldLabel>{field.label}</FieldLabel>}
      />
    )
  }
  return (
    <InputController
      {...common}
      control={control}
      name={key}
      rules={requiredRules}
      type="text"
      autoComplete="off"
      inputClassName={controlClass}
      customLabel={<FieldLabel required={required}>{field.label}</FieldLabel>}
    />
  )
}

export function HrEmployeeProfile({ employee, initialTab = 'overview' }: HrEmployeeProfileProps) {
  const viewer = useAuthStore((s) => s.user)
  const { canId } = usePermission()
  const canDeactivate = canId('hr.employees.deactivate') || canId('hr.employees.edit')
  const canReactivate = canId('hr.employees.edit')
  const canEditEmployee = canId('hr.employees.edit')
  const canEditLoginCredential = canEditEmployee
  const canEditPosition = canEditEmployee
  const canManagePositions = canId('position.manage')
  // Giấy tờ hành chính: HR sửa hồ sơ hoặc admin kho tài liệu — xem & thêm / sửa / xoá như nhau.
  const canManageRecords = canId('hr.employees.edit') || canId('hr.documents.manage')
  const { data: positionCatalog } = useEmployeePositions()
  const { mutate: patchUser, isPending: patchPending } = useUpdateEmployeeById()
  const { data: employeeSummary } = useEmployee(employee.id)
  const deactivate = useDeactivateEmployee()
  const updateEmployee = useUpdateEmployee()
  const [confirmPending, setConfirmPending] = useState<'deactivate' | 'reactivate' | null>(null)
  const [tab, setTab] = useState<ProfileTabId>(initialTab)
  const [editingSection, setEditingSection] = useState<ProfileSectionId | null>(null)
  const { mutate: uploadPortrait, isPending: portraitUploading } = useUploadMePortrait()
  const [uploadedPortrait, setUploadedPortrait] = useState<string | null>(null)
  const { data: divisionsList = [] } = useQuery({
    queryKey: ['organization', 'divisions-list'],
    queryFn: () => organizationApi.getDivisionsList(),
    staleTime: 60_000,
  })
  const { data: teamsList = [] } = useQuery({
    queryKey: ['organization', 'teams-list'],
    queryFn: () => organizationApi.getTeamsList(),
    staleTime: 60_000,
  })
  const { data: jobTitlesData } = useQuery({
    queryKey: ['profile', 'job-titles'],
    queryFn: () => profileApi.getJobTitles(),
  })
  const jobTitles = useMemo(() => jobTitlesData ?? [], [jobTitlesData])
  const { data: directManagersData } = useDirectManagerOptions()
  const managers = useMemo(() => directManagersData?.data ?? [], [directManagersData])
  const directManagerOptions = useMemo(
    () =>
      buildDirectManagerSelectOptions(
        managers,
        employee.id,
        employee.directManager,
        positionCatalog
      ),
    [managers, employee.id, employee.directManager, positionCatalog]
  )
  const { data: teamLeadersData } = useTeamLeaderOptions()
  const teamLeaderGroups = useMemo(
    () =>
      buildTeamLeaderOptionGroups(teamLeadersData?.data ?? [], {
        employeeId: employee.id,
        employeeTeamName: employee.teamGroup,
        current: employee.teamLeader,
      }),
    [teamLeadersData, employee.id, employee.teamGroup, employee.teamLeader]
  )

  const savedValues = useCallback(
    (): EditRecord => ({
      ...userToEdit(employee, managers),
      employmentStatusUi: resolveEmploymentStatusUi(employee, employeeSummary?.status),
      role: toDisplayRole(employeeSummary?.role ?? employee.role),
      positionId: employeeSummary?.positionId ?? employee.positionId ?? '',
    }),
    [
      employee,
      employeeSummary?.status,
      employeeSummary?.role,
      employeeSummary?.positionId,
      managers,
    ]
  )

  const form = useForm<EditRecord>({
    defaultValues: userToEdit(employee, managers),
  })
  const { control, handleSubmit, reset, setValue } = form
  const { isDirty } = form.formState
  const selectedTeamId = useWatch({ control, name: 'teamId' }) ?? ''
  const selectedDivisionId = useWatch({ control, name: 'divisionId' }) ?? ''
  const selectedPositionId = useWatch({ control, name: 'positionId' })
  const prevDivisionIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (prevDivisionIdRef.current === null) {
      prevDivisionIdRef.current = selectedDivisionId
      return
    }
    if (prevDivisionIdRef.current !== selectedDivisionId) {
      setValue('teamId', '')
      setValue('extraTeamIds', [])
      prevDivisionIdRef.current = selectedDivisionId
    }
  }, [selectedDivisionId, setValue])

  const resetToSaved = useCallback(() => {
    const values = savedValues()
    prevDivisionIdRef.current = values.divisionId?.trim() ?? ''
    reset(values)
  }, [reset, savedValues])

  useEffect(() => {
    if (editingSection) return
    resetToSaved()
  }, [editingSection, resetToSaved])

  const divisions = useMemo(
    () => divisionsList.map((d) => ({ id: d.id, name: d.name })),
    [divisionsList]
  )
  const teams = useMemo(() => {
    const divisionId = selectedDivisionId.trim()
    const mapped = teamsList.map((t) => ({
      id: t.id,
      name: t.name,
      teamGroupId: t.teamGroupId,
    }))
    if (!divisionId) return mapped.map(({ id, name }) => ({ id, name }))
    return mapped.filter((t) => t.teamGroupId === divisionId).map(({ id, name }) => ({ id, name }))
  }, [teamsList, selectedDivisionId])
  const allTeamOptions = useMemo(
    () => teamsList.map((t) => ({ value: t.id, label: t.name })),
    [teamsList]
  )
  const teamNameById = useMemo(() => new Map(teamsList.map((t) => [t.id, t.name])), [teamsList])

  const canManageEmploymentStatus = canManageEmploymentStatusRole(viewer?.role)
  const employeeRole = toDisplayRole(employeeSummary?.role ?? employee.role)
  const savedPositionId = employeeSummary?.positionId ?? employee.positionId ?? null
  const positionLabel = positionDisplayName(savedPositionId, positionCatalog, employeeRole)
  /** Role sau khi lưu = vai trò đi kèm chức vụ đang chọn (BOD / Quản lý được bỏ trống nhóm). */
  const selectedRole: Role =
    positionCatalog?.find((p) => p.id === selectedPositionId)?.linkedRole ?? employeeRole
  const currentLevelId = employeeSummary?.currentLevel ?? 'tap_su'

  const isOwnProfile = viewer?.id === employee.id
  const onPortraitFile = (file: File) => {
    uploadPortrait(file, {
      onSuccess: (res) => {
        toast.success('Đã cập nhật ảnh đại diện')
        setUploadedPortrait(res.portraitRef)
        if (viewer) {
          useAuthStore.getState().setUser({ ...viewer, portraitRef: res.portraitRef })
        }
      },
      onError: (err) => toast.error(getApiErrorMessage(err)),
    })
  }

  const initialEmploymentStatusUi = resolveEmploymentStatusUi(employee, employeeSummary?.status)
  const onSaveProfile = handleSubmit(
    (values) => {
      const profilePatch = toPatch(values, employee, managers) as unknown as IHrEmployeeProfileState
      const statusChanged =
        canManageEmploymentStatus && values.employmentStatusUi !== initialEmploymentStatusUi
      const positionChanged =
        canEditPosition && !!values.positionId && values.positionId !== (savedPositionId ?? '')

      const applyOrgChanges = () => {
        if (statusChanged && values.employmentStatusUi === 'resigned') {
          deactivate.mutate(employee.id)
        }
        const orgPatch: PatchEmployeeInput = {}
        if (statusChanged && values.employmentStatusUi !== 'resigned') {
          orgPatch.status = values.employmentStatusUi === 'transferred' ? 'TRANSFERRED' : 'ACTIVE'
        }
        if (positionChanged) {
          orgPatch.positionId = values.positionId
        }
        if (Object.keys(orgPatch).length > 0) {
          updateEmployee.mutate({ id: employee.id, patch: orgPatch })
        }
      }

      patchUser(
        { id: employee.id, patch: profilePatch },
        {
          onSuccess: () => {
            applyOrgChanges()
            setEditingSection(null)
          },
        }
      )
    },
    () => toast.error('Vui lòng kiểm tra lại các ô được đánh dấu')
  )

  const isInactive = employeeSummary
    ? employeeSummary.status === 'INACTIVE'
    : isEmploymentInactive(employee.employmentStatus)
  /** Khoá mọi nút hành động khi có bất kỳ thao tác nào đang chạy (lưu, upload ảnh, mở tài liệu…). */
  const anyActionPending = useAnyActionPending()
  const isSaving =
    patchPending || deactivate.isPending || updateEmployee.isPending || anyActionPending

  const handleConfirmPending = () => {
    if (!confirmPending) return
    if (confirmPending === 'deactivate') {
      deactivate.mutate(employee.id)
    } else {
      updateEmployee.mutate({ id: employee.id, patch: { status: 'ACTIVE' } })
    }
    setConfirmPending(null)
  }

  const startEdit = (id: ProfileSectionId) => {
    if (editingSection === id) return
    if (editingSection && isDirty) {
      toast.info('Hãy lưu hoặc huỷ mục đang sửa trước khi sửa mục khác.')
      return
    }
    resetToSaved()
    setEditingSection(id)
  }
  const cancelEdit = () => {
    resetToSaved()
    setEditingSection(null)
  }

  const displayText = (key: MeUserDisplayKey): string => {
    switch (key) {
      case 'divisionId':
        return (
          divisions.find((d) => d.id === employee.divisionId)?.name ??
          employee.departmentName?.trim() ??
          ''
        )
      case 'teamId':
        return teamNameById.get(employee.teamId ?? '') ?? employee.teamGroup?.trim() ?? ''
      case 'jobTitle':
        return (
          jobTitles.find((j) => j.value === employee.jobTitle)?.label ??
          employee.jobTitle?.trim() ??
          ''
        )
      case 'teamLeaderUserId':
        return (
          employee.teamLeader?.fullNameLegal?.trim() || employee.teamLeader?.email?.trim() || ''
        )
      case 'employeeCardStatus':
        return employeeCardStatusLabel(employee.employeeCardStatus)
      case 'employeeCardColorId': {
        const c = employee.employeeCardColor
        return c ? `${c.name}${c.isActive ? '' : ' (đã ẩn)'}` : ''
      }
      default: {
        if (DATE_DISPLAY_KEYS.has(key)) {
          return formatUserDateForReadonlyDisplay(employee[key] as string | null)
        }
        const v = employee[key]
        return v == null ? '' : String(v).trim()
      }
    }
  }

  const requiredKeys = new Set<string>(requiredProfileFields(employeeRole).map((f) => f.key))
  const missing = requiredProfileFields(employeeRole).filter((f) => isBlankValue(employee[f.key]))
  const tabMissing = missing.reduce<Partial<Record<ProfileTabId, number>>>((acc, f) => {
    const t = tabOfSlot(f.key)
    acc[t] = (acc[t] ?? 0) + 1
    return acc
  }, {})

  const editorCtx: EditorCtx = {
    employee,
    control,
    divisions,
    teams,
    jobTitles,
    directManagerOptions,
    teamLeaderGroups,
    canManageCardColors: canEditEmployee,
    teamOptional: roleMayHaveNoTeam(selectedRole),
  }

  const extraTeamIds = employee.extraTeamIds ?? employee.teamIds?.slice(1) ?? []
  const statusUi = initialEmploymentStatusUi
  const statusText = employeeSummary
    ? statusLabelVi(employeeSummary.status)
    : (EMPLOYMENT_STATUS_OPTIONS.find((o) => o.value === statusUi)?.label ?? '')

  const buildItem = (slot: ProfileSlot): ProfileFieldItem | null => {
    const label = profileSlotLabel(slot)
    const wide = WIDE_SLOTS.has(slot)
    switch (slot) {
      case 'extraTeams': {
        const names = extraTeamIds.map((id) => teamNameById.get(id) ?? id)
        return {
          key: slot,
          label,
          wide,
          value: names.join(', '),
          empty: names.length === 0,
          editor: canEditEmployee ? (
            <EmployeeExtraTeamsField
              control={control}
              name="extraTeamIds"
              primaryTeamId={selectedTeamId}
              allTeams={allTeamOptions}
            />
          ) : undefined,
        }
      }
      case 'position':
        return {
          key: slot,
          label,
          value: positionLabel,
          empty: !positionLabel,
          editor: canEditPosition ? (
            <EmployeePositionField
              control={control}
              name="positionId"
              savedPositionId={savedPositionId}
              canManage={canManagePositions}
            />
          ) : undefined,
        }
      case 'orderNumber':
        return {
          key: slot,
          label,
          empty: false,
          lock: 'auto',
          display: <EmployeeOrderNumberField employeeId={employee.id} />,
        }
      case 'employmentStatus':
        return {
          key: slot,
          label,
          value: statusText,
          empty: !statusText,
          editor:
            canEditEmployee && canManageEmploymentStatus ? (
              <EmploymentStatusField control={control} />
            ) : undefined,
        }
      case 'attachmentIdFront':
      case 'attachmentIdBack':
        return {
          key: slot,
          label,
          empty: isBlankValue(employee[slot]),
          required: requiredKeys.has(slot),
          display: (
            <IdCardPhotoUploadField
              employeeId={employee.id}
              field={slot}
              label={<ProfileItemLabel>{label}</ProfileItemLabel>}
              objectPath={employee[slot]}
              canEdit={canEditEmployee}
            />
          ),
        }
      case 'cvAttachmentRef':
        return {
          key: slot,
          label,
          empty: isBlankValue(employee.cvAttachmentRef),
          display: (
            <CvUploadField
              employeeId={employee.id}
              label={<ProfileItemLabel>{label}</ProfileItemLabel>}
              objectPath={employee.cvAttachmentRef}
              canEdit={canEditEmployee}
            />
          ),
        }
      default: {
        const spec = HR_FIELD_SPEC.get(slot)
        if (!spec || spec.kind === 'portrait') return null
        const text = displayText(slot)
        return {
          key: slot,
          label: spec.label,
          wide,
          multiline: isMultilineSlot(slot),
          value: text,
          empty: text === '',
          required: requiredKeys.has(slot),
          editor: canEditEmployee ? renderEditor(spec, editorCtx) : undefined,
        }
      }
    }
  }

  const renderSection = (def: ProfileSectionDef) => {
    const items = def.slots.map(buildItem).filter((item): item is ProfileFieldItem => item !== null)
    return (
      <ProfileSectionCard
        key={def.id}
        title={def.title}
        items={items}
        editing={editingSection === def.id}
        saving={isSaving}
        editDisabled={isSaving}
        onEdit={() => startEdit(def.id)}
        onCancel={cancelEdit}
        onSave={onSaveProfile}
        note={SECTION_NOTE[def.id]}
      />
    )
  }

  const name = employee.fullNameLegal?.trim() || employee.displayName?.trim() || 'Nhân viên'
  const teamText = displayText('teamId')
  const contractText = displayText('teamPosition')
  const showAccountAction =
    !canManageEmploymentStatus && (isInactive ? canReactivate : canDeactivate)

  const tabs = PROFILE_TAB_ORDER.filter((id) => id !== 'records' || canManageRecords).map((id) => ({
    id,
    label: id === 'other' ? 'Tài khoản & khác' : PROFILE_TAB_LABEL[id],
    missing: tabMissing[id],
  }))

  const birthAge = ageFromBirthDate(employee.birthDate)

  const rail = (
    <ProfileSummaryRail
      name={name}
      subtitle={[displayText('jobTitle'), positionLabel].filter(Boolean).join(' · ')}
      photoUrl={resolvePublicAssetUrl(uploadedPortrait ?? employee.portraitRef)}
      onUploadPhoto={isOwnProfile ? onPortraitFile : undefined}
      photoUploading={portraitUploading}
      photoUploadDisabled={anyActionPending}
      badges={[
        ...(statusText
          ? [
              {
                label: statusText,
                tone: employeeSummary
                  ? STATUS_TONE[employeeSummary.status]
                  : statusUi === 'working'
                    ? ('success' as const)
                    : statusUi === 'transferred'
                      ? ('info' as const)
                      : ('neutral' as const),
                dot: true,
              },
            ]
          : []),
        ...(contractText ? [{ label: contractText, tone: 'neutral' as const }] : []),
      ]}
      facts={[
        { icon: Hash, label: 'Mã nhân viên', value: displayText('employeeCodePrimary') },
        { icon: IdCard, label: 'Mã định danh', value: displayText('employeeIdentifier') },
        { icon: Building2, label: 'Phòng ban', value: displayText('divisionId') },
        {
          icon: Users,
          label: 'Nhóm',
          value: teamText,
          sub: extraTeamIds.length > 0 ? `+${extraTeamIds.length} nhóm bổ sung` : undefined,
        },
        { icon: UserCheck, label: 'Trưởng nhóm', value: displayText('teamLeaderUserId') },
        {
          icon: BriefcaseBusiness,
          label: 'Quản lý cấp trên',
          value: displayText('directManager'),
          tallOnly: true,
        },
        {
          icon: CalendarDays,
          label: 'Vào làm',
          value: displayText('startDateWork'),
          sub: formatTenure(employee.startDateWork) || undefined,
        },
        {
          icon: Cake,
          label: 'Ngày sinh',
          value: displayText('birthDate'),
          sub: birthAge != null ? `${birthAge} tuổi` : undefined,
          tallOnly: true,
        },
        { icon: Phone, label: 'Điện thoại', value: displayText('phonePrimary') },
        { icon: Mail, label: 'Email', value: displayText('email'), truncate: true },
      ]}
      level={
        employeeSummary
          ? {
              title: levelPillText(employeeSummary.currentLevel),
              stars: employeeSummary.currentStar,
              maxStars: 6,
            }
          : null
      }
      completeness={{ done: requiredKeys.size - missing.length, total: requiredKeys.size }}
    />
  )

  const missingItems = missing.map((f) => ({
    key: f.key,
    label: f.label,
    onClick: () => setTab(tabOfSlot(f.key)),
  }))

  const header = (
    <ProfilePageHeader
      breadcrumb={
        <>
          <Link
            to="/hr-admin"
            search={{ page: 1, pageSize: 15 }}
            className="font-medium text-[#006C49] hover:underline dark:text-emerald-400"
          >
            Danh sách nhân sự
          </Link>
          <ChevronRight className="size-3.5" aria-hidden />
          <span className="truncate">{name}</span>
        </>
      }
      title="Hồ sơ nhân sự"
    />
  )

  return (
    <Form {...form}>
      <ProfilePageFrame
        header={header}
        rail={rail}
        notice={missingItems.length > 0 ? <ProfileMissingBanner missing={missingItems} /> : null}
        toolbar={<ProfileTabBar tabs={tabs} value={tab} onChange={setTab} />}
        contentKey={tab}
        data-current-level-id={currentLevelId}
      >
        {tab === 'overview' ? (
          <>
            <EmployeeProjectsCard
              owner={{ kind: 'employee', employeeId: employee.id }}
              canEdit={canEditEmployee}
            />
            <div className="grid gap-4 xl:grid-cols-2">
              <ProfilePersonalSummaryCard u={employee} onViewAll={() => setTab('personal')} />
              <OrgChangeHistory
                employeeId={employee.id}
                limit={3}
                onViewAll={() => setTab('work')}
              />
            </div>
            <EmployeeChecklistsCard employeeId={employee.id} />
          </>
        ) : (
          sectionsOfTab(tab).map(renderSection)
        )}

        {tab === 'work' ? (
          <>
            <EmployeeProjectsCard
              owner={{ kind: 'employee', employeeId: employee.id }}
              canEdit={canEditEmployee}
            />
            <OrgChangeHistory employeeId={employee.id} />
          </>
        ) : null}

        {tab === 'records' && canManageRecords ? (
          <EmployeeDocumentsPanel owner={{ kind: 'employee', userId: employee.id }} canManage />
        ) : null}

        {tab === 'other' ? (
          <>
            <EmployeeLoginCredentialCard
              employeeId={employee.id}
              canEdit={canEditLoginCredential}
            />
            {showAccountAction ? (
              <section
                aria-label={isInactive ? 'Kích hoạt lại tài khoản' : 'Ngừng hoạt động tài khoản'}
                className={cn(
                  profileCardClass,
                  'flex flex-wrap items-center justify-between gap-4 px-6 py-5',
                  !isInactive && 'border-red-200 dark:border-red-900/60'
                )}
              >
                <div className="min-w-[240px] flex-1">
                  <h3 className="text-[15px] font-semibold">
                    {isInactive ? 'Kích hoạt lại tài khoản' : 'Ngừng hoạt động tài khoản'}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {isInactive
                      ? 'Nhân sự sẽ được khôi phục quyền đăng nhập.'
                      : 'Nhân sự sẽ không đăng nhập được nữa. Có thể kích hoạt lại sau.'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => setConfirmPending(isInactive ? 'reactivate' : 'deactivate')}
                  className={cn(
                    'h-10 min-h-10 rounded-lg bg-white px-4 text-sm font-semibold shadow-none dark:bg-transparent',
                    isInactive
                      ? 'border-[#006C49]/40 text-[#006C49] hover:bg-[#006C49]/10'
                      : 'border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40'
                  )}
                >
                  {isInactive ? 'Kích hoạt lại' : 'Vô hiệu hoá tài khoản'}
                </Button>
              </section>
            ) : null}
          </>
        ) : null}
      </ProfilePageFrame>

      {!canManageEmploymentStatus ? (
        <ConfirmDialog
          open={confirmPending !== null}
          onOpenChange={(open) => {
            if (!open) setConfirmPending(null)
          }}
          title={
            confirmPending === 'deactivate' ? 'Vô hiệu hóa tài khoản?' : 'Kích hoạt lại tài khoản?'
          }
          description={
            confirmPending === 'deactivate'
              ? 'Nhân viên sẽ không thể đăng nhập sau khi bị vô hiệu hóa.'
              : 'Nhân viên sẽ được khôi phục quyền đăng nhập.'
          }
          confirmLabel={confirmPending === 'deactivate' ? 'Vô hiệu hóa' : 'Kích hoạt'}
          destructive={confirmPending === 'deactivate'}
          onConfirm={handleConfirmPending}
        />
      ) : null}
    </Form>
  )
}
