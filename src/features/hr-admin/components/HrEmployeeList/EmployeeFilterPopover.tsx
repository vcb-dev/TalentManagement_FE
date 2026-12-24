import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  EMPLOYEE_CARD_STATUS_LABEL,
  EMPLOYEE_CARD_STATUSES,
  type EmployeeCardStatusFilter,
} from '@/features/hr-admin/employeeCard'
import {
  EDUCATION_FILTER_OPTIONS,
  EMPLOYEE_FILTER_NONE,
  EMPLOYEE_STATUS_FILTER_OPTIONS,
  employeeFilterChips,
  GENDER_FILTER_OPTIONS,
  RESET_EMPLOYEE_LIST_FILTER,
  TENURE_FILTER_OPTIONS,
  type EmployeeFilterLookups,
  type EmployeeListFilterPatch,
  type EmployeeListFilterValue,
  type EmployeeStatusFilter,
} from '@/features/hr-admin/employeeListFilters'
import { teamPositionOptions } from '@/features/hr-admin/teamPositionOptions'
import type { EmployeeTenureRange } from '@/features/hr-admin/types'
import { LEVEL_LABELS, LEVELS, STARS_PER_LEVEL, type LevelCode } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { SlidersHorizontal } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { PeriodPicker } from './PeriodPicker'

type Option = { value: string; label: string }
export type TeamOptionGroup = Option & { teams: Option[] }

/** Năm vào làm sớm nhất trong dữ liệu là 2016 — để dư vài năm. */
const START_YEAR_MIN = 2015
/** Mục "không lọc" — khác mọi giá trị thật (Radix Select không nhận value rỗng). */
const ALL = '__all'

const LEVEL_OPTIONS: Option[] = LEVELS.map((l) => ({ value: l, label: LEVEL_LABELS[l] }))
const STAR_OPTIONS: Option[] = Array.from({ length: 7 }, (_, n) => ({
  value: String(n),
  label: `${n} sao`,
}))
const MONTH_OPTIONS: Option[] = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `Tháng ${i + 1}`,
}))
const CARD_STATUS_OPTIONS: Option[] = EMPLOYEE_CARD_STATUSES.map((s) => ({
  value: s,
  label: EMPLOYEE_CARD_STATUS_LABEL[s],
}))

const fieldLabelClass = 'text-xs font-medium text-muted-foreground'
/** Ô đang lọc đổi viền + chữ xanh để thấy ngay giữa nhiều trường. */
const activeFieldClass = 'border-button/50 bg-button/5 text-button'

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-border/70 px-4 py-4 first:border-t-0">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{children}</div>
    </section>
  )
}

function SelectField({
  label,
  allLabel,
  value,
  options = [],
  groups = [],
  noneLabel,
  onChange,
}: {
  label: string
  allLabel: string
  value: string | undefined
  options?: Option[]
  groups?: Array<{ label: string; options: Option[] }>
  /** Có truyền = cho lọc người chưa cập nhật trường này. */
  noneLabel?: string
  onChange: (value: string | undefined) => void
}) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className={fieldLabelClass}>
        {label}
      </Label>
      <Select
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? undefined : next)}
      >
        <SelectTrigger
          id={id}
          className={cn(
            'h-10 w-full border border-border bg-background px-3 text-sm font-medium shadow-none hover:bg-muted/50 focus:ring-button/25 [&>span]:truncate [&>svg]:text-muted-foreground',
            value !== undefined && activeFieldClass
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          <SelectItem value={ALL}>{allLabel}</SelectItem>
          {noneLabel ? <SelectItem value={EMPLOYEE_FILTER_NONE}>{noneLabel}</SelectItem> : null}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
          {groups.map((g) => (
            <SelectGroup key={g.label}>
              <SelectLabel className="text-xs text-muted-foreground">{g.label}</SelectLabel>
              {g.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export interface EmployeeFilterPopoverProps {
  value: EmployeeListFilterValue
  onChange: (patch: EmployeeListFilterPatch) => void
  teamGroups: TeamOptionGroup[]
  /** Trưởng nhóm bị BE khoá theo team mình → ẩn phòng ban và team. */
  showTeamFilter: boolean
  jobTitles: Option[]
  lookups: EmployeeFilterLookups
}

export function EmployeeFilterPopover({
  value,
  onChange,
  teamGroups,
  showTeamFilter,
  jobTitles,
  lookups,
}: EmployeeFilterPopoverProps) {
  const [open, setOpen] = useState(false)
  const startId = useId()
  const leaveId = useId()
  const activeCount = employeeFilterChips(value).length
  const toNumber = (v: string | undefined) => (v === undefined ? undefined : Number(v))

  const visibleTeamGroups = value.departmentId
    ? teamGroups.filter((g) => g.value === value.departmentId)
    : teamGroups
  const periodTrigger = (isActive: boolean) =>
    cn(
      'rounded-md border-border bg-background shadow-none hover:bg-muted/50',
      isActive && activeFieldClass
    )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={activeCount > 0 ? `Bộ lọc, đang dùng ${activeCount}` : 'Bộ lọc'}
          className={cn(
            'h-[42px] shrink-0 gap-2 rounded-xl border-border/80 bg-card/90 px-4 text-sm font-semibold shadow-sm ring-1 ring-border/60 backdrop-blur-sm hover:bg-muted',
            (open || activeCount > 0) &&
              'border-button/40 bg-button/10 text-button ring-button/20 hover:bg-button/15 dark:text-emerald-300'
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Bộ lọc
          {activeCount > 0 ? (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-button px-1.5 text-xs font-bold leading-5 text-white">
              {activeCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="flex max-h-[min(40rem,var(--radix-popover-content-available-height))] w-[min(46rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">Bộ lọc nhân sự</p>
            <p className="text-xs text-muted-foreground">
              Áp dụng cho danh sách và file Xuất Excel
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 min-h-0 shrink-0 px-2 text-xs font-semibold text-muted-foreground hover:text-destructive"
            onClick={() => onChange(RESET_EMPLOYEE_LIST_FILTER)}
            disabled={activeCount === 0}
          >
            Xoá tất cả
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <FilterSection title="Công việc">
            <SelectField
              label="Trạng thái làm việc"
              allLabel="Đang làm việc"
              value={value.status === 'active' ? undefined : value.status}
              options={EMPLOYEE_STATUS_FILTER_OPTIONS.filter((o) => o.value !== 'active')}
              onChange={(v) => onChange({ status: (v ?? 'active') as EmployeeStatusFilter })}
            />
            <SelectField
              label="Cấp độ"
              allLabel="Mọi cấp độ"
              value={value.level}
              options={LEVEL_OPTIONS}
              onChange={(v) => {
                const level = v as LevelCode | undefined
                // Tập sự không tính sao: giữ lọc sao sẽ ra danh sách rỗng khó hiểu.
                const dropStar = level !== undefined && STARS_PER_LEVEL[level] === 0
                onChange(dropStar ? { level, star: undefined } : { level })
              }}
            />
            <SelectField
              label="Số sao"
              allLabel="Mọi số sao"
              value={value.star === undefined ? undefined : String(value.star)}
              options={STAR_OPTIONS}
              onChange={(v) => onChange({ star: toNumber(v) })}
            />
            <SelectField
              label="Loại hợp đồng"
              allLabel="Mọi loại hợp đồng"
              noneLabel="Chưa cập nhật"
              value={value.teamPosition}
              options={teamPositionOptions}
              onChange={(teamPosition) => onChange({ teamPosition })}
            />
            {showTeamFilter ? (
              <>
                <SelectField
                  label="Phòng ban"
                  allLabel="Tất cả phòng ban"
                  noneLabel="Chưa có phòng ban"
                  value={value.departmentId}
                  options={lookups.departments}
                  onChange={(departmentId) => {
                    const keepTeam =
                      departmentId === undefined ||
                      teamGroups
                        .find((g) => g.value === departmentId)
                        ?.teams.some((t) => t.value === value.teamId)
                    onChange(keepTeam ? { departmentId } : { departmentId, teamId: undefined })
                  }}
                />
                <SelectField
                  label="Team"
                  allLabel={value.departmentId ? 'Mọi team trong phòng ban' : 'Tất cả team'}
                  value={value.teamId}
                  groups={visibleTeamGroups.map((g) => ({ label: g.label, options: g.teams }))}
                  onChange={(teamId) => onChange({ teamId })}
                />
              </>
            ) : null}
            <SelectField
              label="Chuyên môn"
              allLabel="Mọi chuyên môn"
              noneLabel="Chưa cập nhật"
              value={value.jobTitle}
              options={jobTitles}
              onChange={(jobTitle) => onChange({ jobTitle })}
            />
            <SelectField
              label="Trưởng nhóm phụ trách"
              allLabel="Mọi trưởng nhóm"
              noneLabel="Chưa có trưởng nhóm"
              value={value.teamLeaderId}
              options={lookups.teamLeaders}
              onChange={(teamLeaderId) => onChange({ teamLeaderId })}
            />
            <SelectField
              label="Dự án"
              allLabel="Tất cả dự án"
              noneLabel="Không tham gia dự án"
              value={value.projectId}
              options={lookups.projects}
              onChange={(projectId) => onChange({ projectId })}
            />
          </FilterSection>

          <FilterSection title="Thời gian">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={startId} className={fieldLabelClass}>
                Vào làm
              </Label>
              <PeriodPicker
                id={startId}
                aria-label="Thời gian vào làm"
                value={{ day: value.startDay, month: value.startMonth, year: value.startYear }}
                onChange={(p) =>
                  onChange({ startDay: p.day, startMonth: p.month, startYear: p.year })
                }
                minYear={START_YEAR_MIN}
                triggerClassName={periodTrigger(
                  Boolean(value.startDay || value.startMonth || value.startYear)
                )}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={leaveId} className={fieldLabelClass}>
                Nghỉ việc
              </Label>
              <PeriodPicker
                id={leaveId}
                aria-label="Thời gian nghỉ việc"
                value={{ day: value.leaveDay, month: value.leaveMonth, year: value.leaveYear }}
                onChange={(p) => {
                  const patch = { leaveDay: p.day, leaveMonth: p.month, leaveYear: p.year }
                  // Người đang làm gần như không có ngày nghỉ → bỏ lọc mặc định "Đang làm việc".
                  const widen = p.year !== undefined && value.status === 'active'
                  onChange(widen ? { ...patch, status: 'all' } : patch)
                }}
                minYear={START_YEAR_MIN}
                triggerClassName={periodTrigger(
                  Boolean(value.leaveDay || value.leaveMonth || value.leaveYear)
                )}
              />
            </div>
            <SelectField
              label="Thâm niên"
              allLabel="Mọi thâm niên"
              value={value.tenure}
              options={TENURE_FILTER_OPTIONS}
              onChange={(v) => onChange({ tenure: v as EmployeeTenureRange | undefined })}
            />
          </FilterSection>

          <FilterSection title="Cá nhân và thẻ nhân viên">
            <SelectField
              label="Giới tính"
              allLabel="Tất cả"
              noneLabel="Chưa cập nhật"
              value={value.gender}
              options={GENDER_FILTER_OPTIONS}
              onChange={(gender) => onChange({ gender })}
            />
            <SelectField
              label="Trình độ học vấn"
              allLabel="Mọi trình độ"
              noneLabel="Chưa cập nhật"
              value={value.educationLevel}
              options={EDUCATION_FILTER_OPTIONS}
              onChange={(educationLevel) => onChange({ educationLevel })}
            />
            <SelectField
              label="Tháng sinh"
              allLabel="Mọi tháng"
              value={value.birthMonth === undefined ? undefined : String(value.birthMonth)}
              options={MONTH_OPTIONS}
              onChange={(v) => onChange({ birthMonth: toNumber(v) })}
            />
            <SelectField
              label="Tình trạng cấp thẻ"
              allLabel="Tất cả"
              noneLabel="Chưa cập nhật"
              value={value.cardStatus}
              options={CARD_STATUS_OPTIONS}
              onChange={(v) => onChange({ cardStatus: v as EmployeeCardStatusFilter | undefined })}
            />
            <SelectField
              label="Màu thẻ"
              allLabel="Tất cả màu"
              noneLabel="Chưa có màu"
              value={value.cardColorId}
              options={lookups.cardColors}
              onChange={(cardColorId) => onChange({ cardColorId })}
            />
          </FilterSection>
        </div>
      </PopoverContent>
    </Popover>
  )
}
