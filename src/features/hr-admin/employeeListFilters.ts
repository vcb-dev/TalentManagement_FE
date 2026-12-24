import { LEVEL_LABELS } from '@/lib/constants'
import { EMPLOYEE_CARD_FILTER_NONE, EMPLOYEE_CARD_STATUS_LABEL } from './employeeCard'
import { periodLabel } from './components/HrEmployeeList/PeriodPicker'
import type { EmployeeFilters, EmployeeListStatus, EmployeeTenureRange } from './types'

/** Khớp `dateMatchesMonthYear` ở BE. */
export function isoDateMatchesMonthYear(
  iso: string | null | undefined,
  month?: number,
  year?: number,
  day?: number
): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso?.trim() ?? '')
  if (!m) return false
  if (day !== undefined && Number(m[3]) !== day) return false
  if (month !== undefined && Number(m[2]) !== month) return false
  if (year !== undefined && Number(m[1]) !== year) return false
  return true
}

/** Giá trị lọc "chưa cập nhật" — khớp `EMPTY_FILTER_VALUE` ở BE. */
export const EMPLOYEE_FILTER_NONE = 'none'

/** Các bộ lọc trong popover "Bộ lọc" — cùng một tên trên URL, trong state và ở query BE. */
export const EMPLOYEE_LIST_FILTER_KEYS = [
  'level',
  'star',
  'teamPosition',
  'departmentId',
  'teamId',
  'jobTitle',
  'teamLeaderId',
  'projectId',
  'startDay',
  'startMonth',
  'startYear',
  'leaveDay',
  'leaveMonth',
  'leaveYear',
  'tenure',
  'gender',
  'educationLevel',
  'birthMonth',
  'cardStatus',
  'cardColorId',
] as const satisfies ReadonlyArray<keyof EmployeeFilters>

type EmployeeListFilterKey = (typeof EMPLOYEE_LIST_FILTER_KEYS)[number]
type EmployeeListFilterFields = Pick<EmployeeFilters, EmployeeListFilterKey>

export type EmployeeStatusFilter = 'all' | EmployeeListStatus
export type EmployeeListFilterValue = EmployeeListFilterFields & { status: EmployeeStatusFilter }
/** Key có mặt với giá trị `undefined` = bỏ lọc key đó. */
export type EmployeeListFilterPatch = Partial<EmployeeListFilterValue>

/** Lấy đúng nhóm bộ lọc này ra khỏi search params / `EmployeeFilters`. */
export function pickEmployeeListFilters(
  source: EmployeeListFilterFields
): EmployeeListFilterFields {
  return Object.fromEntries(
    EMPLOYEE_LIST_FILTER_KEYS.map((key) => [key, source[key]])
  ) as EmployeeListFilterFields
}

/** "Xoá tất cả" — ghi rõ từng key để bên áp dụng xoá hết giá trị cũ. */
export const RESET_EMPLOYEE_LIST_FILTER: EmployeeListFilterPatch = {
  ...pickEmployeeListFilters({}),
  status: 'active',
}

type Option<T extends string = string> = { value: T; label: string }

export const EMPLOYEE_STATUS_FILTER_OPTIONS: Option<EmployeeStatusFilter>[] = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'active', label: 'Đang làm việc' },
  { value: 'probation', label: 'Thử việc' },
  { value: 'reserved', label: 'Bảo lưu' },
  { value: 'transferred', label: 'Điều chuyển' },
  { value: 'inactive', label: 'Đã nghỉ việc' },
]

export const TENURE_FILTER_OPTIONS: Option<EmployeeTenureRange>[] = [
  { value: 'lt_3m', label: 'Dưới 3 tháng' },
  { value: '3_6m', label: 'Từ 3 đến dưới 6 tháng' },
  { value: '6_12m', label: 'Từ 6 tháng đến dưới 1 năm' },
  { value: '1_3y', label: 'Từ 1 đến dưới 3 năm' },
  { value: 'gte_3y', label: 'Từ 3 năm trở lên' },
]

export const GENDER_FILTER_OPTIONS: Option[] = ['Nam', 'Nữ'].map((v) => ({ value: v, label: v }))

/** Hồ sơ ghi tay nhiều kiểu ("12/12", "Đại Học"…) — BE gộp về các nhóm này khi lọc. */
export const EDUCATION_FILTER_OPTIONS: Option[] = [
  'Tiến sĩ',
  'Thạc sĩ',
  'Đại học',
  'Đại học - Chưa tốt nghiệp',
  'Cao đẳng',
  'Trung cấp',
  'THPT',
  'THCS',
  'Khác',
].map((v) => ({ value: v, label: v }))

/** Danh mục job title gồm cả giá trị ghép ("Global, Video Editor") → tách thành từng chuyên môn. */
export function jobTitleFilterOptions(titles: ReadonlyArray<{ value: string }>): Option[] {
  const byKey = new Map<string, string>()
  for (const part of titles.flatMap((t) => t.value.split(','))) {
    const label = part.trim()
    const key = label.toLocaleLowerCase('vi')
    if (label && !byKey.has(key)) byKey.set(key, label)
  }
  return [...byKey.values()]
    .sort((a, b) => a.localeCompare(b, 'vi'))
    .map((v) => ({ value: v, label: v }))
}

/** Danh mục để đổi id trên URL thành tên hiển thị. */
export type EmployeeFilterLookups = {
  departments: Option[]
  teams: Option[]
  projects: Option[]
  teamLeaders: Option[]
  cardColors: Option[]
}

export type EmployeeFilterChip = { id: string; text: string; clear: EmployeeListFilterPatch }

/** Mỗi bộ lọc đang bật → một chip; ngày / tháng / năm của cùng một mốc là một bộ lọc. */
export function employeeFilterChips(
  v: EmployeeListFilterValue,
  lookups?: EmployeeFilterLookups
): EmployeeFilterChip[] {
  const chips: EmployeeFilterChip[] = []
  const add = (id: string, name: string, text: string | null, clear: EmployeeListFilterPatch) => {
    if (text !== null) chips.push({ id, text: `${name}: ${text}`, clear })
  }
  const nameOf = (options: Option[] | undefined, value: string | undefined, none: string) =>
    value === undefined
      ? null
      : value === EMPLOYEE_FILTER_NONE
        ? none
        : // Danh mục chưa tải xong hoặc mục đã bị xoá — vẫn phải thấy là đang lọc.
          (options?.find((o) => o.value === value)?.label ?? '…')
  const plain = (value: string | undefined) =>
    value === undefined ? null : value === EMPLOYEE_FILTER_NONE ? 'Chưa cập nhật' : value

  if (v.status !== 'active') {
    add('status', 'Trạng thái', nameOf(EMPLOYEE_STATUS_FILTER_OPTIONS, v.status, ''), {
      status: 'active',
    })
  }
  add('level', 'Cấp độ', v.level ? LEVEL_LABELS[v.level] : null, { level: undefined })
  add('star', 'Số sao', v.star === undefined ? null : `${v.star} sao`, { star: undefined })
  add('teamPosition', 'Hợp đồng', plain(v.teamPosition), { teamPosition: undefined })
  add('departmentId', 'Phòng ban', nameOf(lookups?.departments, v.departmentId, 'Chưa có'), {
    departmentId: undefined,
  })
  add('teamId', 'Team', nameOf(lookups?.teams, v.teamId, 'Chưa có'), { teamId: undefined })
  add('jobTitle', 'Chuyên môn', plain(v.jobTitle), { jobTitle: undefined })
  add('teamLeaderId', 'Trưởng nhóm', nameOf(lookups?.teamLeaders, v.teamLeaderId, 'Chưa có'), {
    teamLeaderId: undefined,
  })
  add('projectId', 'Dự án', nameOf(lookups?.projects, v.projectId, 'Không tham gia'), {
    projectId: undefined,
  })
  add(
    'start',
    'Vào làm',
    periodLabel({ day: v.startDay, month: v.startMonth, year: v.startYear }),
    { startDay: undefined, startMonth: undefined, startYear: undefined }
  )
  add(
    'leave',
    'Nghỉ việc',
    periodLabel({ day: v.leaveDay, month: v.leaveMonth, year: v.leaveYear }),
    { leaveDay: undefined, leaveMonth: undefined, leaveYear: undefined }
  )
  add('tenure', 'Thâm niên', nameOf(TENURE_FILTER_OPTIONS, v.tenure, ''), { tenure: undefined })
  add('gender', 'Giới tính', plain(v.gender), { gender: undefined })
  add('educationLevel', 'Học vấn', plain(v.educationLevel), { educationLevel: undefined })
  add('birthMonth', 'Sinh', v.birthMonth ? `Tháng ${v.birthMonth}` : null, {
    birthMonth: undefined,
  })
  add(
    'cardStatus',
    'Thẻ',
    v.cardStatus === undefined
      ? null
      : v.cardStatus === EMPLOYEE_CARD_FILTER_NONE
        ? 'Chưa cập nhật'
        : EMPLOYEE_CARD_STATUS_LABEL[v.cardStatus],
    { cardStatus: undefined }
  )
  add('cardColorId', 'Màu thẻ', nameOf(lookups?.cardColors, v.cardColorId, 'Chưa có'), {
    cardColorId: undefined,
  })
  return chips
}
