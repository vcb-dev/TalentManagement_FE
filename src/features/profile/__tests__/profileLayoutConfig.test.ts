import { describe, expect, it } from 'vitest'
import {
  PROFILE_SECTIONS,
  ageFromBirthDate,
  formatTenure,
  isBlankValue,
  tabOfSlot,
} from '@/features/profile/components/ProfileLayout/profileLayoutConfig'
import { requiredProfileFields } from '@/features/profile/profileCompleteness'

const NOW = new Date('2026-11-25T10:00:00')

describe('formatTenure', () => {
  it('đếm năm + tháng từ ngày vào làm', () => {
    expect(formatTenure('2024-07-15', NOW)).toBe('2 năm 4 tháng')
    expect(formatTenure('15/07/2024', NOW)).toBe('2 năm 4 tháng')
  })

  it('chưa đủ tháng thì không làm tròn lên', () => {
    expect(formatTenure('2026-10-26', NOW)).toBe('Dưới 1 tháng')
    expect(formatTenure('2025-11-25', NOW)).toBe('1 năm')
    expect(formatTenure('2026-05-25', NOW)).toBe('6 tháng')
  })

  it('ngày trống / lỗi / tương lai → rỗng', () => {
    expect(formatTenure(null, NOW)).toBe('')
    expect(formatTenure('abc', NOW)).toBe('')
    expect(formatTenure('2027-01-01', NOW)).toBe('')
  })
})

describe('ageFromBirthDate', () => {
  it('tuổi tròn, chưa tới sinh nhật thì chưa tăng', () => {
    expect(ageFromBirthDate('1999-08-12', NOW)).toBe(27)
    expect(ageFromBirthDate('1999-12-01', NOW)).toBe(26)
    expect(ageFromBirthDate('', NOW)).toBeNull()
  })
})

describe('bố cục tab', () => {
  it('mỗi mục bắt buộc của hồ sơ nằm trong một tab (để bấm "còn thiếu" nhảy đúng chỗ)', () => {
    for (const f of requiredProfileFields('MEMBER')) {
      expect(tabOfSlot(f.key), f.key).not.toBe('overview')
    }
  })

  it('không ô nào bị lặp giữa các mục', () => {
    const slots = PROFILE_SECTIONS.flatMap((s) => s.slots)
    expect(new Set(slots).size).toBe(slots.length)
  })

  it('isBlankValue coi chuỗi trắng / mảng rỗng là trống', () => {
    expect(isBlankValue('  ')).toBe(true)
    expect(isBlankValue([])).toBe(true)
    expect(isBlankValue(null)).toBe(true)
    expect(isBlankValue('A612')).toBe(false)
  })
})
