import { describe, expect, it } from 'vitest'
import {
  milestoneDetail,
  milestoneKey,
  reachedLabel,
  stillOnProbation,
} from '../tenureNotification'

const milestone = {
  id: 'u1',
  name: 'Nguyễn Văn A',
  avatarUrl: null,
  departmentName: 'Marketing',
  teamNames: ['Team A'],
  teamPosition: 'Full-time thử việc',
  employeeIdentifier: 'A700',
  startDate: '2026-09-22',
  reachedAt: '2026-12-22',
}

describe('thông báo đủ 3 tháng', () => {
  it('nhãn thời gian theo ngày lịch', () => {
    const today = new Date(2026, 11, 24, 8)
    expect(reachedLabel('2026-12-24', today)).toBe('Hôm nay')
    expect(reachedLabel('2026-12-23', today)).toBe('Hôm qua')
    expect(reachedLabel('2026-12-22', today)).toBe('2 ngày trước')
  })

  it('dòng chi tiết ưu tiên team, không có thì phòng ban', () => {
    expect(milestoneDetail(milestone)).toBe('Vào làm 22/09/2026 · Team A')
    expect(milestoneDetail({ ...milestone, teamNames: [] })).toBe('Vào làm 22/09/2026 · Marketing')
    expect(milestoneDetail({ ...milestone, teamNames: [], departmentName: null })).toBe(
      'Vào làm 22/09/2026'
    )
  })

  it('đổi ngày vào làm → khoá khác, coi là thông báo mới', () => {
    expect(milestoneKey(milestone)).not.toBe(
      milestoneKey({ ...milestone, reachedAt: '2026-12-25' })
    )
  })

  it('cảnh báo khi hợp đồng vẫn là thử việc', () => {
    expect(stillOnProbation(milestone)).toBe(true)
    expect(stillOnProbation({ teamPosition: 'Full-time chính thức' })).toBe(false)
  })
})
