import { CustomSelect } from '@/components/shared/CustomSelect'
import { DialogCustom } from '@/components/shared/DialogCustom/DialogCustom'
import { Button } from '@/components/ui/button'
import { useManagerSubmissions } from '@/features/exam/hooks'
import { useGetFeedback } from '@/features/learning-path/hooks'
import { useManagerClasses } from '@/features/manager/hooks'
import { TEAM_EXAM_CLASS_KIND, type managerClassApiSchema } from '@/features/manager/schemas'
import {
  ALL,
  canFilterMyRows,
  classOptions,
  defaultGradingTab,
  departmentOptions,
  filterGradingRows,
  scopeToMyRows,
  tabCounts,
  type GradingStatusFilter,
  type GradingTab,
} from '@/features/manager/gradingFilters'
import { Checkbox } from '@/components/ui/checkbox'
import {
  dateIsoInVietnam,
  explicitSubmissionDeadlineIso,
  timeHmInVietnam,
} from '@/features/teacher/submissionDeadline'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, MessageSquareText, School, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ExportAssignedGradingButton } from '@/features/exam/components/ExportAssignedGradingButton'
import type { z } from 'zod'
import { examPaperMaxPoints, formatTotalScore } from '@/features/exam-papers/scoring'
import { GraderChips, GradingProgressCell, GradingScopeSummary } from './GradingRowParts'
import { ManagerScreenLayout } from './ManagerScreenLayout'

/** BOD/HR/MANAGER chấm chéo toàn hệ thống — không giới hạn theo lớp/lịch được gán. */
const SEES_ALL_GRADING_ROLES = ['BOD', 'HR', 'MANAGER']

type ManagerClassRow = z.infer<typeof managerClassApiSchema>

const PAGE_SIZE = 6

type TemporalStatus = 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED'

function getTemporalStatus({
  dateIso,
  startTime,
  endTime,
  endAtIso,
}: Pick<FlatRow, 'dateIso' | 'startTime' | 'endTime' | 'endAtIso'>): {
  label: string
  badgeClass: string
  status: TemporalStatus
} {
  if (!dateIso || !startTime || !endTime) {
    return {
      label: 'Không xác định',
      badgeClass: 'bg-muted text-muted-foreground',
      status: 'UPCOMING',
    }
  }

  const now = new Date().getTime()
  const start = new Date(`${dateIso}T${startTime}:00+07:00`).getTime()
  const end = endAtIso
    ? new Date(endAtIso).getTime()
    : new Date(`${dateIso}T${endTime}:00+07:00`).getTime()

  if (now < start) {
    return {
      label: 'Sắp diễn ra',
      badgeClass: 'bg-blue-100 text-blue-700 ring-1 ring-blue-200',
      status: 'UPCOMING',
    }
  }
  if (now <= end) {
    return {
      label: 'Đang diễn ra',
      badgeClass: 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200 animate-pulse',
      status: 'IN_PROGRESS',
    }
  }
  return {
    label: 'Đã kết thúc',
    badgeClass: 'bg-gray-100 text-gray-600 ring-1 ring-gray-200',
    status: 'COMPLETED',
  }
}

function formatViDateIso(dateIso: string): string {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/** "23/11/2026" hoặc "23/11/2026 – 24/11/2026" khi hạn nộp sang ngày khác. */
function formatRowDateRange(dateIso: string, endDateIso?: string): string {
  const start = formatViDateIso(dateIso)
  if (!endDateIso || endDateIso === dateIso) return start
  return `${start} – ${formatViDateIso(endDateIso)}`
}

type FlatRow = {
  key: string
  topic: string
  className: string
  classId: string
  scheduleId?: string
  /** Người chấm của lịch thi (nhiều người: mỗi người chấm mọi bài). */
  graderNames: string[]
  status: ManagerClassRow['status']
  dateIso?: string
  startTime?: string
  endTime?: string
  /** Ngày kết thúc (khác `dateIso` khi hạn nộp kéo dài nhiều ngày). */
  endDateIso?: string
  /** Mốc kết thúc tuyệt đối (ISO) khi lịch có hạn nộp tường minh. */
  endAtIso?: string
  total: number
  pending: number
  drafts: number
  usesExamPaperSystem: boolean
  /** Lịch thi theo team (lớp ẩn TEAM_EXAM). */
  isTeamExam: boolean
  /** Phòng ban của các team được giao (lịch thi theo team). */
  departments: string[]
  /** Tên các team được giao (lịch thi theo team). */
  teamNames: string[]
  /** Người đang xem được giao chấm lịch này (trong danh sách người chấm / giáo viên lớp). */
  isMine: boolean
}

/** Thông tin team/phòng ban của lớp — dùng cho lọc theo phòng ban. */
function teamInfo(c: ManagerClassRow): Pick<FlatRow, 'isTeamExam' | 'departments' | 'teamNames'> {
  const isTeamExam = c.kind === TEAM_EXAM_CLASS_KIND
  const teams = isTeamExam ? c.targetTeams : []
  return {
    isTeamExam,
    departments: [...new Set(teams.map((t) => t.departmentName).filter((d): d is string => !!d))],
    teamNames: teams.map((t) => t.name),
  }
}

/** Ngày thi (đậm) + khung giờ (nhạt). */
function ScheduleTime({ row, align }: { row: FlatRow; align: 'start' | 'center' }) {
  if (!row.dateIso) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <div
      className={cn(
        'flex flex-col gap-0.5 whitespace-nowrap',
        align === 'center' ? 'items-center' : 'items-start'
      )}
    >
      <span className="text-sm font-semibold tabular-nums text-foreground">
        {formatRowDateRange(row.dateIso, row.endDateIso)}
      </span>
      {row.startTime && row.endTime ? (
        <span className="text-xs tabular-nums text-muted-foreground">
          {row.startTime} – {row.endTime}
        </span>
      ) : null}
    </div>
  )
}

/** "Chấm thi" (còn bài cần chấm) hoặc "Xem bài đã chấm" (đã chấm hết). */
function GradeButton({
  row,
  onClick,
  className,
}: {
  row: FlatRow
  onClick: () => void
  className?: string
}) {
  const allGraded = row.total > 0 && row.pending === 0 && row.drafts === 0
  return (
    <Button
      type="button"
      size="sm"
      variant={allGraded ? 'outline' : 'default'}
      className={cn(
        'whitespace-nowrap font-semibold',
        allGraded
          ? 'border-[#006C49]/40 text-[#006C49] hover:bg-[#006C49]/5'
          : 'bg-[#006C49] text-white hover:bg-[#006C49]/90',
        className
      )}
      onClick={onClick}
    >
      {allGraded ? 'Xem bài đã chấm' : 'Chấm thi'}
    </Button>
  )
}

const GRADING_TABS: Array<{ value: GradingTab; label: string; icon: typeof School }> = [
  { value: 'class', label: 'Lớp học', icon: School },
  { value: 'team', label: 'Team theo phòng ban', icon: Users },
]

/** Tab theo loại lịch thi — cùng kiểu thanh tab ở "Quản lý lớp học". */
function GradingTabBar({
  active,
  counts,
  onChange,
}: {
  active: GradingTab
  counts: Record<GradingTab, number> | null
  onChange: (tab: GradingTab) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="Loại lịch thi"
      className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-border bg-muted/40 p-1"
    >
      {GRADING_TABS.map((t) => {
        const selected = active === t.value
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`grading-tab-${t.value}`}
            aria-selected={selected}
            aria-controls="grading-tab-panel"
            onClick={() => onChange(t.value)}
            className={cn(
              'flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40',
              selected ? 'bg-[#006C49] text-white' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <t.icon className="h-3.5 w-3.5" aria-hidden />
            {t.label}
            {counts ? (
              <span
                className={cn(
                  'min-w-5 rounded-full px-1.5 text-center tabular-nums',
                  selected ? 'bg-white/20' : 'bg-muted text-muted-foreground'
                )}
              >
                {counts[t.value]}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function ManagerGradingScreen() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: classes = [], isLoading } = useManagerClasses()
  const { data: submissions = [], isLoading: isLoadingSubmissions } = useManagerSubmissions({
    mine: true,
  })
  const seesAllGrading = !!user?.role && SEES_ALL_GRADING_ROLES.includes(user.role)
  const [page, setPage] = useState(1)
  /** null = chưa chọn tab → mở tab có lịch (xem `defaultGradingTab`). */
  const [tabChoice, setTabChoice] = useState<GradingTab | null>(null)
  /** null = chưa chọn → bật sẵn "Chỉ lịch tôi chấm" khi được giao chấm. */
  const [mineOnlyChoice, setMineOnlyChoice] = useState<boolean | null>(null)
  const [filterDepartment, setFilterDepartment] = useState<string>(ALL)
  const [filterClass, setFilterClass] = useState<string>(ALL)
  const [filterGrading, setFilterGrading] = useState<GradingStatusFilter>('all')
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null)
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null)
  const {
    data: feedback,
    isLoading: isLoadingFeedback,
    isError,
  } = useGetFeedback(
    selectedClassId || '',
    selectedScheduleId || undefined,
    !!selectedClassId?.length
  )

  // Bài ở các lịch thi mình là người chấm (mỗi người chấm mọi bài) → nút xuất Excel câu hỏi – trả lời.
  const myAssignedCount = submissions.filter(
    (s) => !!user?.id && s.graderUserIds.includes(user.id) && s.status !== 'started'
  ).length

  // Flatten classes + schedules into rows
  const allRows: FlatRow[] = useMemo(() => {
    const result: FlatRow[] = []

    type ClassSchedule = NonNullable<ManagerClassRow['schedules']>[number]
    const isClassTeacher = (c: ManagerClassRow) => c.teacher?.userId === user?.id
    // Được giao chấm: có tên trong danh sách người chấm (lịch cũ chưa có danh sách: người chấm duy
    // nhất) hoặc là giáo viên lớp.
    const isAssignedSchedule = (c: ManagerClassRow, s: ClassSchedule) =>
      isClassTeacher(c) ||
      s.graders.some((g) => g.userId === user?.id) ||
      (s.graders.length === 0 && s.examTeacherUserId === user?.id)
    const canGradeSchedule = (c: ManagerClassRow, s: ClassSchedule) =>
      seesAllGrading ||
      isClassTeacher(c) ||
      s.examTeacherUserId === user?.id ||
      s.graders.some((g) => g.userId === user?.id)

    for (const c of classes) {
      const teacherNames = c.teacher?.name ? [c.teacher.name] : []
      const team = teamInfo(c)
      const examSchedules =
        c.schedules?.filter(
          (s) => s.isExam || s.location === 'Nộp bài trực tuyến' || s.topic?.includes('Hạn nộp')
        ) || []
      const classDurationMin = (c.examQuestions as any)?.duration || 60

      if (examSchedules.length === 0) {
        if (!seesAllGrading && !isClassTeacher(c)) continue

        const classSubmissions = submissions.filter(
          (s) => s.classId?.toLowerCase() === c.id.toLowerCase()
        )
        const dateStr = c.examDate ? c.examDate.split('T')[0] : undefined
        const startStr = c.examDate
          ? new Date(c.examDate).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : '08:00'

        // Tính endTime thực tế dựa trên duration
        const startTimeObj = c.examDate ? new Date(c.examDate) : new Date()
        const endTimeObj = new Date(startTimeObj.getTime() + classDurationMin * 60 * 1000)
        const endStr = endTimeObj.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })

        result.push({
          key: c.id,
          topic: 'Kỳ thi (Mặc định lớp)',
          className: c.name,
          classId: c.id,
          graderNames: teacherNames,
          status: c.status,
          dateIso: dateStr,
          startTime: startStr,
          endTime: endStr,
          total: classSubmissions.length,
          pending: classSubmissions.filter((s) => s.status === 'pending').length,
          drafts: classSubmissions.filter((s) => s.status === 'grading').length,
          // Đề chuẩn (ExamPaper) luôn gắn theo schedule cụ thể — lớp không có
          // schedule nào thì chỉ có thể là luồng JSON cũ cấp lớp.
          usesExamPaperSystem: false,
          ...team,
          isMine: isClassTeacher(c),
        })
      } else {
        for (const s of examSchedules) {
          if (!canGradeSchedule(c, s)) continue

          const scheduleSubmissions = submissions.filter(
            (sub) => sub.scheduleId?.toLowerCase() === s.id.toLowerCase()
          )

          // Lịch "hạn nộp" có deadline tường minh (giáo viên gia hạn, có thể sang ngày khác)
          // → dùng đúng deadline đó thay vì suy từ giờ bắt đầu + thời lượng.
          const deadlineIso = explicitSubmissionDeadlineIso(s)
          let endStr: string
          let endDateIso: string | undefined
          if (deadlineIso) {
            endStr = timeHmInVietnam(deadlineIso)
            endDateIso = dateIsoInVietnam(deadlineIso)
          } else {
            // Ưu tiên duration từ scheduleQuestions, nếu không có lấy từ classQuestions
            const durationMin = (s.examQuestions as any)?.duration || classDurationMin
            const startTimeObj = new Date(`${s.dateIso}T${s.startTime}:00+07:00`)
            const endTimeObj = new Date(startTimeObj.getTime() + durationMin * 60 * 1000)
            endStr = endTimeObj.toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
              timeZone: 'Asia/Ho_Chi_Minh',
            })
          }

          result.push({
            key: s.id,
            topic: s.topic,
            className: c.name,
            classId: c.id,
            scheduleId: s.id,
            // Nhiều người chấm (mỗi người chấm mọi bài) → liệt kê tất cả; lịch cũ → người chấm duy nhất.
            graderNames:
              s.graders.length > 0
                ? s.graders.map((g) => g.name)
                : s.examTeacherName
                  ? [s.examTeacherName]
                  : teacherNames,
            status: c.status,
            dateIso: s.dateIso,
            startTime: s.startTime,
            endTime: endStr,
            endDateIso,
            endAtIso: deadlineIso ?? undefined,
            total: scheduleSubmissions.length,
            pending: scheduleSubmissions.filter((sub) => sub.status === 'pending').length,
            drafts: scheduleSubmissions.filter((sub) => sub.status === 'grading').length,
            usesExamPaperSystem: (s.examPaperIds?.length ?? 0) > 0,
            ...team,
            isMine: isAssignedSchedule(c, s),
          })
        }
      }
    }

    // Sắp xếp: ngày muộn nhất lên trước, rồi theo giờ bắt đầu muộn nhất
    result.sort((a, b) => {
      const da = a.dateIso || '0000-00-00'
      const db = b.dateIso || '0000-00-00'
      if (da !== db) return db.localeCompare(da)
      const ta = a.startTime || '00:00'
      const tb = b.startTime || '00:00'
      return tb.localeCompare(ta)
    })

    return result
  }, [classes, submissions, user?.id, seesAllGrading])

  // BOD/HR/MANAGER thấy mọi lịch — "Chỉ lịch tôi chấm" (bật sẵn) để chỉ còn lịch mình được giao.
  const showMineToggle = canFilterMyRows(seesAllGrading, allRows)
  const mineOnly = showMineToggle && (mineOnlyChoice ?? true)
  const scopedRows = useMemo(() => scopeToMyRows(allRows, mineOnly), [allRows, mineOnly])

  // Thống kê theo đúng các lịch đang hiện (khi bật "Chỉ lịch tôi chấm": bài của lịch mình chấm).
  const scopedSubmissions = useMemo(() => {
    if (!mineOnly) return submissions
    const scheduleIds = new Set(
      scopedRows.flatMap((r) => (r.scheduleId ? [r.scheduleId.toLowerCase()] : []))
    )
    // Dòng cấp lớp (lớp chưa có lịch thi) đếm mọi bài của lớp — như cột tiến độ của dòng đó.
    const classIds = new Set(
      scopedRows.filter((r) => !r.scheduleId).map((r) => r.classId.toLowerCase())
    )
    return submissions.filter(
      (s) =>
        (!!s.scheduleId && scheduleIds.has(s.scheduleId.toLowerCase())) ||
        (!!s.classId && classIds.has(s.classId.toLowerCase()))
    )
  }, [mineOnly, scopedRows, submissions])
  const totalPending = scopedSubmissions.filter((s) => s.status === 'pending').length
  const totalDone = scopedSubmissions.filter((s) => s.status === 'done').length

  // Lựa chọn cho bộ lọc: phòng ban (lịch thi theo team) và lớp học (bỏ lớp ẩn của lịch thi team)
  const departments = useMemo(() => departmentOptions(scopedRows), [scopedRows])
  const classChoices = useMemo(() => classOptions(scopedRows), [scopedRows])
  const counts = useMemo(() => tabCounts(scopedRows), [scopedRows])
  const tab = tabChoice ?? defaultGradingTab(counts)

  const filteredRows = useMemo(
    () =>
      filterGradingRows(scopedRows, {
        tab,
        department: filterDepartment,
        classId: filterClass,
        grading: filterGrading,
      }),
    [scopedRows, tab, filterDepartment, filterClass, filterGrading]
  )

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  // Reset page when filter changes
  const emptyMessage =
    counts[tab] === 0
      ? mineOnly
        ? 'Bạn chưa được giao chấm lịch thi nào ở mục này.'
        : tab === 'team'
          ? 'Chưa có lịch thi theo team nào.'
          : 'Chưa có lịch thi nào của lớp học.'
      : 'Không có lịch thi nào phù hợp với bộ lọc.'

  const handleTab = (next: GradingTab) => {
    setTabChoice(next)
    setPage(1)
  }
  const handleMineOnly = (checked: boolean) => {
    setMineOnlyChoice(checked)
    // Giữ tab đang xem (tab mặc định tính theo số lịch sẽ đổi khi bật/tắt).
    setTabChoice(tab)
    // Phòng ban / lớp đang chọn có thể không còn trong danh sách mới.
    setFilterDepartment(ALL)
    setFilterClass(ALL)
    setPage(1)
  }
  const handleFilterDepartment = (val: string) => {
    setFilterDepartment(val)
    setPage(1)
  }
  const handleFilterClass = (val: string) => {
    setFilterClass(val)
    setPage(1)
  }
  const handleFilterGrading = (val: string) => {
    setFilterGrading(val as GradingStatusFilter)
    setPage(1)
  }

  // Lịch thi có gán đề chuẩn (ExamPaper — tự chấm MCQ, gán ngẫu nhiên) cần màn chấm
  // riêng, khác với màn chấm theo bộ câu hỏi JSON cũ của các lịch thi chưa gán đề chuẩn.
  const openFeedback = (row: FlatRow) => {
    setSelectedClassId(row.classId)
    setSelectedScheduleId(row.scheduleId || null)
    setShowFeedbackModal(true)
  }

  const gotoGrading = (row: FlatRow) => {
    if (row.usesExamPaperSystem && row.scheduleId) {
      void navigate({
        to: '/manager/grade-editor-exam/$scheduleId',
        params: { scheduleId: row.scheduleId },
      })
      return
    }
    void navigate({
      to: '/manager/grade-class/$classId',
      params: { classId: row.classId },
      search: row.scheduleId ? ({ scheduleId: row.scheduleId } as any) : {},
    })
  }

  return (
    <ManagerScreenLayout hideHubNav hideToolbar>
      <div className="mb-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl font-bold">Chấm bài thi</h1>
          {myAssignedCount > 0 ? <ExportAssignedGradingButton count={myAssignedCount} /> : null}
        </div>

        {/* Stats summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Tổng bài đã nộp
            </p>
            <p className="mt-1 text-3xl font-bold text-foreground">
              {isLoadingSubmissions ? '—' : scopedSubmissions.length}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">Chờ chấm</p>
            <p className="mt-1 text-3xl font-bold text-rose-700">
              {isLoadingSubmissions ? '—' : totalPending}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
              Đã chấm xong
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-700">
              {isLoadingSubmissions ? '—' : totalDone}
            </p>
          </div>
        </div>

        <GradingTabBar active={tab} counts={isLoading ? null : counts} onChange={handleTab} />

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {tab === 'team' ? (
              <CustomSelect
                value={filterDepartment}
                onValueChange={handleFilterDepartment}
                options={[
                  { label: 'Tất cả phòng ban', value: ALL },
                  ...departments.map((name) => ({ label: name, value: name })),
                ]}
                triggerClassName="border border-slate-500 py-2 w-[220px]"
              />
            ) : (
              <CustomSelect
                value={filterClass}
                onValueChange={handleFilterClass}
                options={[
                  { label: 'Tất cả lớp', value: ALL },
                  ...classChoices.map((c) => ({ label: c.name, value: c.id })),
                ]}
                triggerClassName="border border-slate-500 py-2 w-[220px]"
              />
            )}
            <CustomSelect
              value={filterGrading}
              onValueChange={handleFilterGrading}
              options={[
                { label: 'Tất cả', value: 'all' },
                { label: 'Chờ chấm', value: 'pending' },
                { label: 'Đã chấm hết', value: 'done' },
                { label: 'Chưa có bài nộp', value: 'no_submission' },
              ]}
              triggerClassName="border border-slate-500 py-2 w-[120px]"
            />
            {showMineToggle ? (
              <label className="relative flex cursor-pointer items-center gap-2 rounded-lg border border-[#006C49]/30 bg-[#006C49]/5 px-3 py-2 text-sm font-semibold text-[#006C49]">
                <Checkbox
                  checked={mineOnly}
                  onCheckedChange={(v) => handleMineOnly(v === true)}
                  className="border-[#006C49] data-[state=checked]:bg-[#006C49] data-[state=checked]:text-white"
                />
                Chỉ lịch tôi chấm
              </label>
            ) : null}
          </div>
          <span className="text-sm text-primary font-bold">{filteredRows.length} lịch thi</span>
        </div>

        {/* Table (desktop) + thẻ (mobile) */}
        <div>
          <div className="space-y-3 md:hidden">
            {isLoading ? (
              <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground shadow-sm">
                Đang tải danh sách bài thi...
              </div>
            ) : paginatedRows.length === 0 ? (
              <div className="rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground shadow-sm">
                {emptyMessage}
              </div>
            ) : (
              paginatedRows.map((row) => {
                const temp = getTemporalStatus(row)
                return (
                  <div
                    key={row.key}
                    className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold leading-snug text-foreground">
                          {row.topic}
                        </h3>
                        <GradingScopeSummary {...row} />
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                          temp.badgeClass
                        )}
                      >
                        {temp.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="col-span-2">
                        <p className="mb-1 text-xs font-medium text-muted-foreground">Người chấm</p>
                        <GraderChips names={row.graderNames} max={3} />
                      </div>
                      <div className="col-span-2">
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          Thời gian thi
                        </p>
                        <ScheduleTime row={row} align="start" />
                      </div>
                    </div>
                    <GradingProgressCell {...row} />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-10 flex-1 font-semibold"
                        onClick={() => openFeedback(row)}
                      >
                        <MessageSquareText className="h-4 w-4" aria-hidden />
                        Feedback
                      </Button>
                      <GradeButton
                        row={row}
                        onClick={() => gotoGrading(row)}
                        className="h-10 flex-1"
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card shadow-sm md:block">
            <table className="w-full min-w-[960px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">
                    {tab === 'team' ? 'Kỳ thi / Phòng ban' : 'Kỳ thi / Lớp'}
                  </th>
                  <th className="w-[220px] px-3 py-3 font-semibold">Người chấm</th>
                  <th className="px-3 py-3 font-semibold">Thời gian thi</th>
                  <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">
                    Trạng thái
                  </th>
                  <th className="w-[210px] px-3 py-3 font-semibold">Tiến độ chấm</th>
                  <th className="px-4 py-3 text-right font-semibold">
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      Đang tải danh sách bài thi...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-muted-foreground"
                    >
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => {
                    const temp = getTemporalStatus(row)
                    return (
                      <tr key={row.key} className="align-top transition-colors hover:bg-muted/25">
                        <td className="max-w-[420px] px-4 py-4">
                          <div className="text-[15px] font-semibold leading-snug text-foreground">
                            {row.topic}
                          </div>
                          <GradingScopeSummary {...row} />
                        </td>
                        <td className="px-3 py-4">
                          <GraderChips names={row.graderNames} />
                        </td>
                        <td className="px-3 py-4">
                          <ScheduleTime row={row} align="start" />
                        </td>
                        <td className="px-3 py-4 text-center">
                          <span
                            className={cn(
                              'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                              temp.badgeClass
                            )}
                          >
                            {temp.label}
                          </span>
                        </td>
                        <td className="px-3 py-4">
                          <GradingProgressCell {...row} />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="whitespace-nowrap font-semibold text-muted-foreground hover:text-foreground"
                              onClick={() => openFeedback(row)}
                            >
                              <MessageSquareText className="h-4 w-4" aria-hidden />
                              Feedback
                            </Button>
                            <GradeButton row={row} onClick={() => gotoGrading(row)} />
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Trang {safePage} / {totalPages} — Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredRows.length)} / {filteredRows.length}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3"
                >
                  ←
                </Button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <Button
                    key={p}
                    type="button"
                    size="sm"
                    variant={p === safePage ? 'default' : 'ghost'}
                    className={cn(
                      'min-w-[32px] px-2',
                      p === safePage && 'bg-primary text-primary-foreground pointer-events-none'
                    )}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </Button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3"
                >
                  →
                </Button>
              </div>
            </div>
          )}

          {/* Show unlinked submissions if any */}
          {(() => {
            const unlinked = submissions.filter((s) => s.classId == null)
            // Bài không thuộc lớp nào thì không thuộc lịch mình chấm → ẩn khi "Chỉ lịch tôi chấm".
            if (mineOnly || unlinked.length === 0) return null
            return (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
                <span className="font-bold text-amber-800">
                  ⚠️ {unlinked.length} bài nộp chưa gắn với lớp cụ thể
                </span>
                <span className="ml-2 text-amber-700">— thành viên chưa được xếp lớp khi thi.</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="ml-3 border-amber-400 text-amber-800 hover:bg-amber-100"
                  onClick={() => void navigate({ to: '/exam/grader' })}
                >
                  Xem bài nộp
                </Button>
              </div>
            )
          })()}
        </div>
      </div>
      {showFeedbackModal && (
        <DialogCustom
          open={showFeedbackModal}
          onOpenChange={setShowFeedbackModal}
          title="Feedback của học viên"
          className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
          children={
            <div className="space-y-4 p-1">
              {isLoadingFeedback ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : isError ? (
                <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
                  <p className="text-sm text-destructive">Không tải được danh sách feedback.</p>
                </div>
              ) : feedback?.feedbacks?.length ? (
                feedback.feedbacks.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl border bg-card p-5 shadow-sm transition-all hover:shadow-md"
                  >
                    <div className="mb-3 flex flex-col gap-2">
                      <h3 className="text-base font-bold uppercase text-foreground">
                        {f.class?.name ?? '—'}
                      </h3>

                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                          {f.schedule?.topic ?? 'Không có chủ đề'}
                        </span>

                        <span className="rounded-full bg-muted px-3 py-1 text-xs">
                          {f.schedule?.dateIso ?? '—'}
                        </span>

                        <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs text-blue-600">
                          {f.submission.fullName}
                        </span>
                      </div>
                    </div>

                    <div className="mb-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="text-xs text-muted-foreground">Điểm số</div>
                        <div className="font-semibold">
                          {formatTotalScore(
                            f.submission.totalScore,
                            f.submission.examPaper?.useCriteriaScale,
                            examPaperMaxPoints(f.submission.examPaper)
                          )}
                        </div>
                      </div>

                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="text-xs text-muted-foreground">Kết quả</div>
                        <div className="font-semibold">{f.submission.outcome ?? '—'}</div>
                      </div>

                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="text-xs text-muted-foreground">Nhận xét GV</div>
                        <div className="font-semibold">{f.submission.graderNote ?? '—'}</div>
                      </div>
                    </div>

                    <div className="rounded-lg border-l-4 border-primary bg-muted/30 p-4">
                      <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">
                        {f.content}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-10">
                  <p className="text-sm text-muted-foreground">Chưa có feedback nào.</p>
                </div>
              )}
            </div>
          }
        />
      )}
    </ManagerScreenLayout>
  )
}
