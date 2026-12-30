import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FormProvider, useForm, useWatch, type Control } from 'react-hook-form'
import { toast } from 'sonner'
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Hash,
  IdCard,
  Mail,
  Phone,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react'
import { SelectGroup, SelectItem, SelectLabel } from '@/components/ui/select'
import { getApiErrorMessage } from '@/lib/axios'
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl'
import { ROLE_LABEL_VI } from '@/lib/roleLabels'
import { useAuthStore } from '@/stores/auth.store'
import {
  type PatchMeUserBody,
  useMyTeamLeaderOptions,
  usePatchMeUser,
  useUploadMePortrait,
} from '@/features/profile/hooks'
import { missingProfileFields, requiredProfileFields } from '@/features/profile/profileCompleteness'
import { useChecklistReminderStore } from '@/features/checklist/loginReminder'
import { profileApi } from '@/features/profile/api'
import { organizationApi } from '@/features/organization/api'
import {
  EmployeeExtraTeamsField,
  extraTeamIdsEqual,
} from '@/features/hr-admin/components/EmployeeExtraTeamsField'
import { MyCvUploadField } from '@/features/hr-admin/components/CvAttachmentField'
import { MyProjectsField } from './MyProjectsField'
import { employeeCardStatusLabel } from '@/features/hr-admin/employeeCard'
import { MyIdCardPhotoUploadField } from '@/features/hr-admin/components/IdCardPhotoField'
import { EmployeeDocumentsPanel } from '@/features/hr-documents/components/EmployeeDocumentsPanel'
import {
  ProfileDateField,
  ProfileInputField,
  ProfileSelectField,
  ProfileTextareaField,
} from '@/features/hr-admin/components/HrEmployeeProfile/profileFormLayout'
import {
  PROFILE_TAB_LABEL,
  PROFILE_TAB_ORDER,
  ProfileCard,
  ProfileItemLabel,
  ProfileMissingBanner,
  ProfilePageFrame,
  ProfilePageHeader,
  ProfilePersonalSummaryCard,
  ProfileSectionCard,
  ProfileSummaryRail,
  ProfileTabBar,
  WIDE_SLOTS,
  formatTenure,
  isBlankValue,
  isMultilineSlot,
  profileSlotLabel,
  sectionsOfTab,
  tabOfSlot,
  type ProfileFieldItem,
  type ProfileSectionDef,
  type ProfileSectionId,
  type ProfileSlot,
  type ProfileTabId,
} from '@/features/profile/components/ProfileLayout'
import {
  IDENTITY_NUMBER_MESSAGE,
  IDENTITY_NUMBER_PATTERN,
  compactIdentityNumber,
} from '@/features/hr-admin/schemas'
import type { MyProfilePage } from '@/features/profile/types'
import {
  formatUserDateForReadonlyDisplay,
  parseStoredDateToInputValue,
} from '@/features/profile/profileDateUtils'
import type {
  MeUserDisplayKey,
  MeUserPatchKey,
  MeUserSelf,
} from '@/features/profile/userSelf.types'
import { ME_USER_PATCH_KEYS } from '@/features/profile/userSelf.types'
import {
  USER_SELF_FORM_SECTIONS,
  USER_WORK_ORG_READONLY_KEYS,
  employeeCodeInputRequiredMessage,
  isDateFormField,
  isEmployeeCodeInputField,
  roleMayHaveNoTeam,
  type UserSelfFieldSpec,
} from '@/features/profile/userSelfFormLayout'

import {
  buildTeamLeaderOptionGroups,
  type TeamLeaderOptionGroup,
} from '@/features/hr-admin/teamLeaderOptions'

/** Giấy tờ hành chính của chính mình — chỉ xem & tải về. */
const SELF_DOCUMENTS_OWNER = { kind: 'self' } as const

export interface MyProfileScreenProps {
  page: MyProfilePage | undefined
  isLoading: boolean
}

/**
 * "Chi nhánh / nơi làm việc" tạm ẩn trên Hồ sơ cá nhân (dữ liệu vẫn giữ, HR vẫn sửa được;
 * không hiện thì cũng không gửi trong PATCH). Dự án tham gia hiện thành thẻ riêng.
 */
const SELF_HIDDEN_SLOTS: ReadonlySet<ProfileSlot> = new Set<ProfileSlot>([
  'workplaceBranch',
  'position',
  'orderNumber',
  'employmentStatus',
  'leaveDateWork',
])

/** Chỉ HR sửa. */
const SELF_READONLY_KEYS: ReadonlySet<MeUserDisplayKey> = new Set<MeUserDisplayKey>([
  ...USER_WORK_ORG_READONLY_KEYS,
  'employeeIdentifier',
  'directManager',
  'email',
  'profileReviewDate',
  'employeeCardStatus',
  'employeeCardColorId',
])

/** Lưu qua endpoint riêng — không gửi trong PATCH hồ sơ. */
const UPLOAD_MANAGED_KEYS: ReadonlySet<MeUserPatchKey> = new Set<MeUserPatchKey>([
  'portraitRef',
  'attachmentIdFront',
  'attachmentIdBack',
  'cvAttachmentRef',
])

const DATE_DISPLAY_KEYS: ReadonlySet<MeUserDisplayKey> = new Set<MeUserDisplayKey>([
  'startDateWork',
  'birthDate',
  'profileReviewDate',
])

const FIELD_SPEC = new Map<string, UserSelfFieldSpec>(
  USER_SELF_FORM_SECTIONS.flatMap((s) => s.fields.map((f) => [f.key, f] as const))
)

function isSelfReadonly(key: MeUserDisplayKey): boolean {
  return SELF_READONLY_KEYS.has(key)
}

function mapCurrentTitleToLevelId(
  title: string
): 'tap_su' | 'biet_viec' | 'duoc_viec' | 'dong_gop_ket_qua' | 'tuong' {
  const normalized = title.trim().toLowerCase()
  if (normalized.includes('tập sự') || normalized.includes('tap su')) return 'tap_su'
  if (normalized.includes('biết việc') || normalized.includes('biet viec')) return 'biet_viec'
  if (normalized.includes('được việc') || normalized.includes('duoc viec')) return 'duoc_viec'
  if (normalized.includes('đóng góp') || normalized.includes('dong gop')) return 'dong_gop_ket_qua'
  if (normalized.includes('làm chủ') || normalized.includes('lam chu')) return 'tuong'
  return 'biet_viec'
}

type EditRecord = Record<MeUserPatchKey, string> & {
  extraTeamIds: string[]
  /** `''` = chưa chọn (SelectController đổi "__none" → ''). */
  teamLeaderUserId: string
}

function userToEdit(u: MeUserSelf): EditRecord {
  const r = {
    ...(Object.fromEntries(ME_USER_PATCH_KEYS.map((k) => [k, ''])) as Record<
      MeUserPatchKey,
      string
    >),
    extraTeamIds: u.extraTeamIds ?? u.teamIds?.slice(1) ?? [],
    teamLeaderUserId: u.teamLeaderUserId ?? '',
  }
  for (const k of ME_USER_PATCH_KEYS) {
    r[k] = isDateFormField(k) ? parseStoredDateToInputValue(u[k]) : u[k] == null ? '' : String(u[k])
  }
  return r
}

/** Chỉ gửi field đã đổi — tránh ghi đè giá trị cũ không parse được (vd. ngày lạ từ Lark). */
function toPatch(edit: EditRecord, initial: EditRecord): PatchMeUserBody {
  const body: PatchMeUserBody = {}
  for (const k of ME_USER_PATCH_KEYS) {
    if (isSelfReadonly(k) || UPLOAD_MANAGED_KEYS.has(k)) continue
    const next = (edit[k] ?? '').trim()
    if (next === (initial[k] ?? '').trim()) continue
    body[k] = next === '' ? null : next
  }
  if (!extraTeamIdsEqual(edit.extraTeamIds ?? [], initial.extraTeamIds)) {
    body.extraTeamIds = edit.extraTeamIds ?? []
  }
  const leader = (edit.teamLeaderUserId ?? '').trim()
  if (leader !== initial.teamLeaderUserId) body.teamLeaderUserId = leader || null
  return body
}

function validatePhone(v: string): true | string {
  const s = v.trim()
  if (!s) return true
  const digits = s.replace(/\D/g, '').length
  return (digits >= 8 && digits <= 15) || 'Số điện thoại cần 8–15 chữ số'
}

function validateBirthDate(v: string): true | string {
  if (!v) return true
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  return new Date(`${v}T12:00:00`) <= end || 'Ngày sinh không được sau hôm nay'
}

function validateIdentityNumber(v: string): true | string {
  const compact = compactIdentityNumber(v)
  return !compact || IDENTITY_NUMBER_PATTERN.test(compact) || IDENTITY_NUMBER_MESSAGE
}

type FieldCtx = {
  u: MeUserSelf
  control: Control<EditRecord>
  divisions: Array<{ value: string; label: string }>
  teams: Array<{ value: string; label: string }>
  jobTitles: Array<{ value: string; label: string }>
  teamLeaderGroups: TeamLeaderOptionGroup[]
}

function renderEditor(field: UserSelfFieldSpec, ctx: FieldCtx): ReactNode {
  const { u, control, divisions, teams, jobTitles, teamLeaderGroups } = ctx

  if (field.kind === 'team-leader-select') {
    return (
      <ProfileSelectField
        control={control}
        name="teamLeaderUserId"
        label={field.label}
        placeholder="Chọn trưởng nhóm quản lý trực tiếp"
      >
        <SelectItem value="__none">Chưa chọn</SelectItem>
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
      </ProfileSelectField>
    )
  }

  const key = field.key as MeUserPatchKey

  /** Chỉ chặn xoá trống; hồ sơ cũ đang trống vẫn lưu được các field khác. */
  const required =
    isEmployeeCodeInputField(field.key) && !(field.key === 'teamId' && roleMayHaveNoTeam(u.role))
  const keepFilled = (v: string) =>
    !required ||
    String(v ?? '').trim() !== '' ||
    String(u[field.key] ?? '').trim() === '' ||
    employeeCodeInputRequiredMessage(field.label)

  if (field.kind === 'division-select' || field.kind === 'team-select') {
    const options = field.kind === 'division-select' ? divisions : teams
    return (
      <ProfileSelectField
        control={control}
        name={key}
        label={field.label}
        required={required}
        rules={required ? { validate: keepFilled } : undefined}
        placeholder={field.kind === 'division-select' ? 'Chọn phòng ban' : 'Chọn nhóm'}
      >
        <SelectItem value="__none">Chưa chọn</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </ProfileSelectField>
    )
  }

  if (field.kind === 'job-title-select') {
    return (
      <ProfileSelectField
        control={control}
        name={key}
        label={field.label}
        placeholder="Chọn vị trí chuyên môn"
      >
        {jobTitles.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </ProfileSelectField>
    )
  }

  if (isDateFormField(field.key)) {
    return (
      <ProfileDateField
        control={control}
        name={key}
        label={field.label}
        required={required}
        rules={
          key === 'birthDate'
            ? { validate: { notFuture: validateBirthDate, keepFilled } }
            : undefined
        }
      />
    )
  }

  if (field.multiline) {
    return <ProfileTextareaField control={control} name={key} label={field.label} />
  }

  if (key === 'identityNumber') {
    return (
      <ProfileInputField
        control={control}
        name={key}
        label={field.label}
        rules={{ validate: validateIdentityNumber }}
        inputMode="numeric"
        placeholder="12 chữ số trên CCCD"
      />
    )
  }

  if (key === 'phonePrimary') {
    return (
      <ProfileInputField
        control={control}
        name={key}
        label={field.label}
        rules={{ validate: validatePhone }}
        inputMode="tel"
        placeholder="09xx xxx xxx"
      />
    )
  }

  if (key === 'fullNameLegal') {
    return (
      <ProfileInputField
        control={control}
        name={key}
        label={field.label}
        placeholder="Nhập họ và tên…"
        rules={{
          validate: (v) => {
            const s = v.trim()
            if (!s) return u.fullNameLegal?.trim() ? 'Họ và tên không được để trống' : true
            return s.length >= 2 || 'Họ tên cần ít nhất 2 ký tự'
          },
        }}
      />
    )
  }

  return (
    <ProfileInputField
      control={control}
      name={key}
      label={field.label}
      required={required}
      rules={required ? { validate: keepFilled } : undefined}
    />
  )
}

function MyProfileScreenLoaded({
  page,
  u,
  tab,
  onTabChange,
}: {
  page: MyProfilePage
  u: MeUserSelf
  tab: ProfileTabId
  onTabChange: (tab: ProfileTabId) => void
}) {
  const user = useAuthStore((s) => s.user)
  const { mutate: patchUser, isPending: patchPending } = usePatchMeUser()
  const { mutate: uploadPortrait, isPending: portraitUploading } = useUploadMePortrait()
  const [uploadedPortrait, setUploadedPortrait] = useState<string | null>(null)
  const [editingSection, setEditingSection] = useState<ProfileSectionId | null>(null)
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

  const initialValues = useMemo(() => userToEdit(u), [u])
  const form = useForm<EditRecord>({ defaultValues: initialValues })
  const { control, handleSubmit, getValues, setValue, reset } = form
  const { isDirty } = form.formState
  const selectedTeamId = useWatch({ control, name: 'teamId' }) ?? ''
  const selectedDivisionId = useWatch({ control, name: 'divisionId' }) ?? ''

  const divisions = useMemo(
    () => divisionsList.map((d) => ({ value: d.id, label: d.name })),
    [divisionsList]
  )
  const teams = useMemo(() => {
    const divisionId = selectedDivisionId.trim()
    return teamsList
      .filter((t) => !divisionId || t.teamGroupId === divisionId)
      .map((t) => ({ value: t.id, label: t.name }))
  }, [teamsList, selectedDivisionId])
  const allTeamOptions = useMemo(
    () => teamsList.map((t) => ({ value: t.id, label: t.name })),
    [teamsList]
  )
  const teamNameById = useMemo(() => new Map(teamsList.map((t) => [t.id, t.name])), [teamsList])
  const jobTitles = useMemo(() => jobTitlesData ?? [], [jobTitlesData])
  const { data: teamLeaderOptions } = useMyTeamLeaderOptions()
  const teamLeaderGroups = useMemo(
    () =>
      buildTeamLeaderOptionGroups(teamLeaderOptions ?? [], {
        employeeId: u.id,
        employeeTeamName: u.teamGroup,
        current: u.teamLeader,
      }),
    [teamLeaderOptions, u.id, u.teamGroup, u.teamLeader]
  )

  const prevDivisionIdRef = useRef(selectedDivisionId)
  useEffect(() => {
    if (prevDivisionIdRef.current === selectedDivisionId) return
    prevDivisionIdRef.current = selectedDivisionId
    const teamId = getValues('teamId')
    if (teamId && teamsList.length > 0 && !teams.some((t) => t.value === teamId)) {
      setValue('teamId', '', { shouldDirty: true })
    }
  }, [selectedDivisionId, teams, teamsList.length, getValues, setValue])

  const resetToSaved = () => {
    prevDivisionIdRef.current = initialValues.divisionId
    reset(initialValues)
  }

  const role = user?.role ?? 'MEMBER'
  const currentLevelId = mapCurrentTitleToLevelId(page.currentLevel.title)
  const onPortraitFile = (file: File) => {
    uploadPortrait(file, {
      onSuccess: (res) => {
        toast.success('Đã cập nhật ảnh đại diện')
        setUploadedPortrait(res.portraitRef)
        // Cập nhật vào auth store để Navbar thay đổi ngay
        if (user) {
          useAuthStore.getState().setUser({
            ...user,
            portraitRef: res.portraitRef,
          })
        }
      },
      onError: (err) => toast.error(getApiErrorMessage(err)),
    })
  }

  const onSave = handleSubmit(
    (values) => {
      const body = toPatch(values, initialValues)
      if (Object.keys(body).length === 0) {
        toast.info('Chưa có thay đổi nào để lưu')
        setEditingSection(null)
        // Ảnh CCCD / CV lưu ngay khi tải lên — bấm Lưu không có gì đổi vẫn coi là cập nhật xong.
        useChecklistReminderStore.getState().resumeChecklists()
        return
      }
      patchUser(body, {
        onSuccess: () => {
          form.reset(values)
          setEditingSection(null)
          toast.success('Đã lưu hồ sơ')
          if (user) {
            const primary = values.teamId?.trim() || null
            const teamIds = primary
              ? [primary, ...(values.extraTeamIds ?? []).filter((id) => id !== primary)]
              : [...(values.extraTeamIds ?? [])]
            useAuthStore.getState().setUser({
              ...user,
              name: values.displayName.trim() || values.fullNameLegal.trim() || user.name,
              teamIds,
            })
          }
        },
        onError: (err) => toast.error(getApiErrorMessage(err) || 'Không lưu được. Thử lại sau.'),
      })
    },
    () => toast.error('Vui lòng kiểm tra lại các ô được đánh dấu')
  )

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
          divisions.find((d) => d.value === u.divisionId)?.label ?? u.departmentName?.trim() ?? ''
        )
      case 'teamId':
        return teamNameById.get(u.teamId ?? '') ?? u.teamGroup?.trim() ?? ''
      case 'jobTitle':
        return jobTitles.find((j) => j.value === u.jobTitle)?.label ?? u.jobTitle?.trim() ?? ''
      case 'teamLeaderUserId':
        return u.teamLeader?.fullNameLegal?.trim() || u.teamLeader?.email?.trim() || ''
      case 'employeeCardStatus':
        return employeeCardStatusLabel(u.employeeCardStatus)
      case 'employeeCardColorId': {
        const c = u.employeeCardColor
        return c ? `${c.name}${c.isActive ? '' : ' (đã ẩn)'}` : ''
      }
      default: {
        if (DATE_DISPLAY_KEYS.has(key)) {
          return formatUserDateForReadonlyDisplay(u[key] as string | null)
        }
        const v = u[key]
        return v == null ? '' : String(v).trim()
      }
    }
  }

  const required = requiredProfileFields(role)
  const requiredKeys = new Set<string>(required.map((f) => f.key))
  // Theo dữ liệu đã lưu — lưu xong BE trả lại hồ sơ mới thì danh sách tự cập nhật.
  const missing = missingProfileFields(u, role)
  const tabMissing = missing.reduce<Partial<Record<ProfileTabId, number>>>((acc, f) => {
    const t = tabOfSlot(f.key)
    acc[t] = (acc[t] ?? 0) + 1
    return acc
  }, {})

  const fieldCtx: FieldCtx = { u, control, divisions, teams, jobTitles, teamLeaderGroups }
  const extraTeamIds = u.extraTeamIds ?? u.teamIds?.slice(1) ?? []

  const buildItem = (slot: ProfileSlot): ProfileFieldItem | null => {
    if (SELF_HIDDEN_SLOTS.has(slot)) return null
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
          editor: (
            <EmployeeExtraTeamsField
              control={control}
              name="extraTeamIds"
              primaryTeamId={selectedTeamId}
              allTeams={allTeamOptions}
            />
          ),
        }
      }
      case 'attachmentIdFront':
      case 'attachmentIdBack':
        return {
          key: slot,
          label,
          empty: isBlankValue(u[slot]),
          required: requiredKeys.has(slot),
          display: (
            <MyIdCardPhotoUploadField
              field={slot}
              label={<ProfileItemLabel>{label}</ProfileItemLabel>}
              objectPath={u[slot]}
            />
          ),
        }
      case 'cvAttachmentRef':
        return {
          key: slot,
          label,
          empty: isBlankValue(u.cvAttachmentRef),
          display: (
            <MyCvUploadField
              label={<ProfileItemLabel>{label}</ProfileItemLabel>}
              objectPath={u.cvAttachmentRef}
            />
          ),
        }
      case 'position':
      case 'orderNumber':
      case 'employmentStatus':
        return null
      default: {
        const spec = FIELD_SPEC.get(slot)
        if (!spec || spec.kind === 'portrait') return null
        const text = displayText(slot)
        const locked = isSelfReadonly(slot)
        return {
          key: slot,
          label: spec.label,
          wide,
          multiline: isMultilineSlot(slot),
          value: text,
          empty: text === '',
          required: requiredKeys.has(slot),
          lock: locked ? 'hr' : undefined,
          editor: locked ? undefined : renderEditor(spec, fieldCtx),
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
        saving={patchPending}
        editDisabled={patchPending}
        onEdit={() => startEdit(def.id)}
        onCancel={cancelEdit}
        onSave={onSave}
      />
    )
  }

  const name = u.fullNameLegal?.trim() || u.displayName?.trim() || user?.name || 'Nhân viên'
  const contractText = displayText('teamPosition')
  const roleLabel = ROLE_LABEL_VI[role as keyof typeof ROLE_LABEL_VI] ?? ''
  const tabs = PROFILE_TAB_ORDER.map((id) => ({
    id,
    label: PROFILE_TAB_LABEL[id],
    missing: tabMissing[id],
  }))

  const projectsCard = (
    <ProfileCard
      title="Dự án tham gia"
      description="Bấm tên dự án để sửa ngày tham gia hoặc ngày rời."
    >
      <MyProjectsField hideLabel />
    </ProfileCard>
  )

  return (
    <FormProvider {...form}>
      <ProfilePageFrame
        data-current-level-id={currentLevelId}
        notice={
          missing.length > 0 ? (
            <ProfileMissingBanner
              hint="các ô cần bổ sung được tô màu cam"
              missing={missing.map((f) => ({
                key: f.key,
                label: f.label,
                onClick: () => onTabChange(tabOfSlot(f.key)),
              }))}
            />
          ) : null
        }
        toolbar={<ProfileTabBar tabs={tabs} value={tab} onChange={onTabChange} />}
        contentKey={tab}
        header={
          <ProfilePageHeader
            title="Hồ sơ của tôi"
            description="Mục có biểu tượng ổ khoá do HR quản lý, bạn chỉ xem được."
          />
        }
        rail={
          <ProfileSummaryRail
            name={name}
            subtitle={[displayText('jobTitle'), roleLabel].filter(Boolean).join(' · ')}
            photoUrl={resolvePublicAssetUrl(uploadedPortrait ?? u.portraitRef)}
            onUploadPhoto={onPortraitFile}
            photoUploading={portraitUploading}
            badges={contractText ? [{ label: contractText, tone: 'neutral' }] : []}
            facts={[
              { icon: Hash, label: 'Mã nhân viên', value: displayText('employeeCodePrimary') },
              { icon: IdCard, label: 'Mã định danh', value: displayText('employeeIdentifier') },
              { icon: Building2, label: 'Phòng ban', value: displayText('divisionId') },
              {
                icon: Users,
                label: 'Nhóm',
                value: displayText('teamId'),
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
                sub: formatTenure(u.startDateWork) || undefined,
              },
              { icon: Phone, label: 'Điện thoại', value: displayText('phonePrimary') },
              {
                icon: Mail,
                label: 'Email',
                value: u.email?.trim() || user?.email || '',
                truncate: true,
              },
            ]}
            level={{
              title: page.currentLevel.title,
              stars: page.currentLevel.filledStars,
              maxStars: page.currentLevel.totalStars,
            }}
            completeness={{ done: required.length - missing.length, total: required.length }}
          />
        }
      >
        {tab === 'overview' ? (
          <>
            {projectsCard}
            <ProfilePersonalSummaryCard u={u} onViewAll={() => onTabChange('personal')} />
          </>
        ) : (
          sectionsOfTab(tab).map(renderSection)
        )}

        {tab === 'work' ? projectsCard : null}

        {tab === 'records' ? (
          <EmployeeDocumentsPanel owner={SELF_DOCUMENTS_OWNER} canManage={false} />
        ) : null}
      </ProfilePageFrame>
    </FormProvider>
  )
}

export function MyProfileScreen({ page, isLoading }: MyProfileScreenProps) {
  const u = page?.userRecord
  const [tab, setTab] = useState<ProfileTabId>('overview')

  if (isLoading || !page || !u) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 p-8 text-muted-foreground">
        {isLoading ? (
          <div className="flex flex-col items-center gap-4">
            <RefreshCw className="h-8 w-8 animate-spin text-[#006C49]/40" />
            <span className="text-sm font-medium">Đang tải hồ sơ…</span>
          </div>
        ) : (
          'Không có dữ liệu'
        )}
      </div>
    )
  }

  return (
    <MyProfileScreenLoaded
      key={`${u.id}-${u.updatedAt}`}
      page={page}
      u={u}
      tab={tab}
      onTabChange={setTab}
    />
  )
}
