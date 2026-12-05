import { describe, expect, it } from 'vitest'
import {
  ALL,
  canFilterMyRows,
  classOptions,
  defaultGradingTab,
  departmentOptions,
  filterGradingRows,
  scopeToMyRows,
  tabCounts,
  type GradingFilterRow,
  type GradingFilters,
} from '../gradingFilters'

const row = (overrides: Partial<GradingFilterRow> & { key: string }) => ({
  classId: 'c-' + overrides.key,
  className: 'Lớp ' + overrides.key,
  isTeamExam: false,
  departments: [],
  total: 1,
  pending: 0,
  ...overrides,
})

const rows = [
  row({ key: 'vh8', classId: 'c-vh8', className: 'Lớp Văn Hóa 8', total: 5, pending: 2 }),
  row({ key: 'vh7', classId: 'c-vh7', className: 'Lớp Văn Hóa 7', total: 0 }),
  // 2 lịch thi cùng lớp Văn Hóa 8
  row({ key: 'vh8b', classId: 'c-vh8', className: 'Lớp Văn Hóa 8', total: 3, pending: 0 }),
  row({
    key: 'team1',
    classId: 'c-team1',
    className: 'Thi theo team: ADS, Media',
    isTeamExam: true,
    departments: ['Phòng Marketing'],
    total: 4,
    pending: 4,
  }),
  row({
    key: 'team2',
    classId: 'c-team2',
    className: 'Thi theo team: Kho, Đào tạo',
    isTeamExam: true,
    departments: ['Phòng Vận hành', 'Phòng Nhân sự'],
    total: 0,
    pending: 0,
  }),
]

const filters = (overrides: Partial<GradingFilters>): GradingFilters => ({
  tab: 'class',
  department: ALL,
  classId: ALL,
  grading: 'all',
  ...overrides,
})

const keys = (list: Array<{ key: string }>) => list.map((r) => r.key)

describe('tabCounts', () => {
  it('đếm số lịch thi mỗi tab', () => {
    expect(tabCounts(rows)).toEqual({ class: 3, team: 2 })
  })
})

describe('departmentOptions', () => {
  it('chỉ lấy phòng ban của lịch thi theo team, không trùng, sắp theo tên', () => {
    expect(departmentOptions(rows)).toEqual(['Phòng Marketing', 'Phòng Nhân sự', 'Phòng Vận hành'])
  })
})

describe('classOptions', () => {
  it('chỉ lấy lớp học thật (bỏ lớp ẩn của lịch thi theo team), mỗi lớp một lần', () => {
    expect(classOptions(rows)).toEqual([
      { id: 'c-vh7', name: 'Lớp Văn Hóa 7' },
      { id: 'c-vh8', name: 'Lớp Văn Hóa 8' },
    ])
  })
})

describe('filterGradingRows', () => {
  it('mỗi tab chỉ hiện đúng loại lịch thi của tab', () => {
    expect(keys(filterGradingRows(rows, filters({ tab: 'class' })))).toEqual(['vh8', 'vh7', 'vh8b'])
    expect(keys(filterGradingRows(rows, filters({ tab: 'team' })))).toEqual(['team1', 'team2'])
  })

  it('tab team: lọc theo phòng ban', () => {
    expect(
      keys(filterGradingRows(rows, filters({ tab: 'team', department: 'Phòng Nhân sự' })))
    ).toEqual(['team2'])
    expect(
      keys(filterGradingRows(rows, filters({ tab: 'team', department: 'Phòng Marketing' })))
    ).toEqual(['team1'])
  })

  it('tab lớp học: lọc theo lớp → mọi lịch thi của lớp đó', () => {
    expect(keys(filterGradingRows(rows, filters({ classId: 'c-vh8' })))).toEqual(['vh8', 'vh8b'])
  })

  it('bộ lọc của tab kia không ảnh hưởng tab đang xem', () => {
    // Đang chọn phòng ban ở tab team nhưng xem tab lớp học → vẫn đủ lịch thi lớp
    expect(
      keys(filterGradingRows(rows, filters({ tab: 'class', department: 'Phòng Marketing' })))
    ).toEqual(['vh8', 'vh7', 'vh8b'])
    expect(keys(filterGradingRows(rows, filters({ tab: 'team', classId: 'c-vh8' })))).toEqual([
      'team1',
      'team2',
    ])
  })

  it('kết hợp với lọc tiến độ chấm', () => {
    expect(
      keys(filterGradingRows(rows, filters({ classId: 'c-vh8', grading: 'pending' })))
    ).toEqual(['vh8'])
    expect(keys(filterGradingRows(rows, filters({ grading: 'no_submission' })))).toEqual(['vh7'])
    expect(
      keys(filterGradingRows(rows, filters({ tab: 'team', grading: 'no_submission' })))
    ).toEqual(['team2'])
  })
})

describe('Chỉ lịch tôi chấm', () => {
  // BOD thấy mọi lịch nhưng chỉ được giao chấm team1 và vh8b.
  const withMine = rows.map((r) => ({ ...r, isMine: r.key === 'team1' || r.key === 'vh8b' }))

  it('chỉ hiện ô lọc cho người thấy mọi lịch và có được giao chấm', () => {
    expect(canFilterMyRows(true, withMine)).toBe(true)
    // Không được giao lịch nào → không có gì để lọc.
    expect(canFilterMyRows(true, rows)).toBe(false)
    // Người chỉ thấy lịch của mình (giáo viên, trưởng nhóm) → không cần ô lọc.
    expect(canFilterMyRows(false, withMine)).toBe(false)
  })

  it('bật thì chỉ còn lịch được giao, tắt thì giữ nguyên', () => {
    expect(keys(scopeToMyRows(withMine, true))).toEqual(['vh8b', 'team1'])
    expect(keys(scopeToMyRows(withMine, false))).toEqual(keys(withMine))
  })

  it('số đếm tab và bộ lọc tính theo danh sách đã thu hẹp', () => {
    const mine = scopeToMyRows(withMine, true)
    expect(tabCounts(mine)).toEqual({ class: 1, team: 1 })
    expect(departmentOptions(mine)).toEqual(['Phòng Marketing'])
    expect(classOptions(mine)).toEqual([{ id: 'c-vh8', name: 'Lớp Văn Hóa 8' }])
  })
})

describe('defaultGradingTab', () => {
  it('mở tab Lớp học khi có lịch lớp', () => {
    expect(defaultGradingTab({ class: 2, team: 5 })).toBe('class')
    expect(defaultGradingTab({ class: 0, team: 0 })).toBe('class')
  })

  it('tab Lớp học trống mà tab Team có lịch → mở tab Team', () => {
    expect(defaultGradingTab({ class: 0, team: 2 })).toBe('team')
  })
})
