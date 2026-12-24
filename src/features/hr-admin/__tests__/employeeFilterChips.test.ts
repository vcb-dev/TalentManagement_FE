import { describe, expect, it } from 'vitest'
import {
  EMPLOYEE_LIST_FILTER_KEYS,
  employeeFilterChips,
  jobTitleFilterOptions,
  pickEmployeeListFilters,
  RESET_EMPLOYEE_LIST_FILTER,
  type EmployeeListFilterValue,
} from '../employeeListFilters'

const lookups = {
  departments: [{ value: 'd1', label: 'Marketing' }],
  teams: [{ value: 't1', label: 'Team A' }],
  projects: [{ value: 'p1', label: 'Hồng Ngọc' }],
  teamLeaders: [{ value: 'u1', label: 'Lan (A100)' }],
  cardColors: [{ value: 'c1', label: 'Xanh' }],
}

const every: EmployeeListFilterValue = {
  status: 'inactive',
  level: 'biet_viec',
  star: 0,
  teamPosition: 'none',
  departmentId: 'd1',
  teamId: 't1',
  jobTitle: 'Video Editor',
  teamLeaderId: 'u1',
  projectId: 'none',
  startDay: 3,
  startMonth: 11,
  startYear: 2026,
  leaveDay: 5,
  leaveMonth: 1,
  leaveYear: 2027,
  tenure: '3_6m',
  gender: 'Nữ',
  educationLevel: 'Đại học',
  birthMonth: 7,
  cardStatus: 'none',
  cardColorId: 'c1',
}

describe('employeeFilterChips', () => {
  it('đổi giá trị lọc thành nhãn đọc được', () => {
    expect(employeeFilterChips(every, lookups).map((c) => c.text)).toEqual([
      'Trạng thái: Đã nghỉ việc',
      'Cấp độ: Biết việc',
      'Số sao: 0 sao',
      'Hợp đồng: Chưa cập nhật',
      'Phòng ban: Marketing',
      'Team: Team A',
      'Chuyên môn: Video Editor',
      'Trưởng nhóm: Lan (A100)',
      'Dự án: Không tham gia',
      'Vào làm: Ngày 03/11/2026',
      'Nghỉ việc: Ngày 05/01/2027',
      'Thâm niên: Từ 3 đến dưới 6 tháng',
      'Giới tính: Nữ',
      'Học vấn: Đại học',
      'Sinh: Tháng 7',
      'Thẻ: Chưa cập nhật',
      'Màu thẻ: Xanh',
    ])
  })

  it('bỏ hết từng chip thì về trạng thái không lọc — không trường nào bị sót', () => {
    const cleared = employeeFilterChips(every).reduce<EmployeeListFilterValue>(
      (v, chip) => ({ ...v, ...chip.clear }),
      every
    )
    expect(employeeFilterChips(cleared)).toEqual([])
    for (const key of EMPLOYEE_LIST_FILTER_KEYS)
      expect([key, cleared[key]]).toEqual([key, undefined])
    expect({ ...every, ...RESET_EMPLOYEE_LIST_FILTER }).toEqual(cleared)
  })

  it('danh mục chưa tải xong vẫn cho thấy là đang lọc', () => {
    expect(employeeFilterChips({ status: 'active', teamId: 't9' }, lookups)).toHaveLength(1)
  })
})

describe('pickEmployeeListFilters / jobTitleFilterOptions', () => {
  it('chỉ lấy các key của bộ lọc', () => {
    const picked = pickEmployeeListFilters({ level: 'tuong', page: 2 } as never)
    expect(picked.level).toBe('tuong')
    expect(picked).not.toHaveProperty('page')
  })

  it('tách chuyên môn ghép, bỏ trùng', () => {
    const titles = ['Global, Video Editor', 'video editor', 'Content'].map((value) => ({ value }))
    expect(jobTitleFilterOptions(titles).map((o) => o.value)).toEqual([
      'Content',
      'Global',
      'Video Editor',
    ])
  })
})
