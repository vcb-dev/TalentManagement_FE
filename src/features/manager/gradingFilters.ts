/**
 * Bộ lọc màn "Chấm bài thi" — 2 tab theo loại lịch thi: "Lớp học" (lọc theo lớp) và
 * "Team theo phòng ban" (lọc theo phòng ban), cùng lọc theo tiến độ chấm. Một dòng = một lịch thi.
 */

export type GradingFilterRow = {
  classId: string
  className: string
  /** Lịch thi theo team (lớp ẩn TEAM_EXAM) — không thuộc lớp học nào. */
  isTeamExam: boolean
  /** Phòng ban của các team được giao (chỉ lịch thi theo team). */
  departments: string[]
  total: number
  pending: number
  /** Lịch người đang xem được giao chấm (có tên trong danh sách người chấm / giáo viên lớp). */
  isMine?: boolean
}

export type GradingStatusFilter = 'all' | 'pending' | 'done' | 'no_submission'

/** 'class' = lịch thi của lớp học; 'team' = lịch thi theo team (phòng ban). */
export type GradingTab = 'class' | 'team'

export type GradingFilters = {
  tab: GradingTab
  /** Tên phòng ban hoặc 'all' (tab team). */
  department: string
  /** id lớp học hoặc 'all' (tab lớp học). */
  classId: string
  grading: GradingStatusFilter
}

export const ALL = 'all'

const byVi = (a: string, b: string) => a.localeCompare(b, 'vi')

const isRowInTab = (row: GradingFilterRow, tab: GradingTab) => row.isTeamExam === (tab === 'team')

/** Số lịch thi của mỗi tab (chưa áp bộ lọc). */
export function tabCounts(rows: GradingFilterRow[]): Record<GradingTab, number> {
  const team = rows.filter((r) => r.isTeamExam).length
  return { class: rows.length - team, team }
}

/**
 * "Chỉ lịch tôi chấm" — chỉ có ý nghĩa với người thấy mọi lịch (BOD/HR/MANAGER) và đang được giao
 * chấm ít nhất một lịch; những người khác vốn chỉ thấy lịch của mình.
 */
export function canFilterMyRows(seesAllGrading: boolean, rows: GradingFilterRow[]): boolean {
  return seesAllGrading && rows.some((r) => r.isMine)
}

/** Giữ lại lịch mình được giao chấm khi bật "Chỉ lịch tôi chấm". */
export function scopeToMyRows<T extends GradingFilterRow>(rows: T[], mineOnly: boolean): T[] {
  return mineOnly ? rows.filter((r) => r.isMine) : rows
}

/** Tab mở sẵn: "Lớp học", trừ khi tab này trống mà tab "Team theo phòng ban" có lịch. */
export function defaultGradingTab(counts: Record<GradingTab, number>): GradingTab {
  return counts.class === 0 && counts.team > 0 ? 'team' : 'class'
}

/** Phòng ban có ít nhất một lịch thi theo team. */
export function departmentOptions(rows: GradingFilterRow[]): string[] {
  return [...new Set(rows.flatMap((r) => (r.isTeamExam ? r.departments : [])))].sort(byVi)
}

/** Lớp học có lịch thi (bỏ lớp ẩn của lịch thi theo team), sắp theo tên. */
export function classOptions(rows: GradingFilterRow[]): Array<{ id: string; name: string }> {
  const byId = new Map<string, string>()
  for (const r of rows) if (!r.isTeamExam) byId.set(r.classId, r.className)
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => byVi(a.name, b.name))
}

export function filterGradingRows<T extends GradingFilterRow>(
  rows: T[],
  filters: GradingFilters
): T[] {
  return rows.filter((r) => {
    if (!isRowInTab(r, filters.tab)) return false
    if (filters.tab === 'team' && filters.department !== ALL) {
      if (!r.departments.includes(filters.department)) return false
    }
    if (filters.tab === 'class' && filters.classId !== ALL && r.classId !== filters.classId) {
      return false
    }
    if (filters.grading === 'pending') return r.pending > 0
    if (filters.grading === 'done') return r.total > 0 && r.pending === 0
    if (filters.grading === 'no_submission') return r.total === 0
    return true
  })
}
