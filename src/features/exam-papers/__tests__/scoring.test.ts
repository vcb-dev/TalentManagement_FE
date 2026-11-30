import { describe, expect, it } from 'vitest'
import {
  averagePoints,
  formatPoints,
  formatTotalScore,
  parseQuestionScore,
  pointsToStoredScore,
} from '../scoring'

describe('scoring', () => {
  it('formatPoints: 1 chữ số thập phân, dấu phẩy, bỏ ",0"', () => {
    expect(formatPoints(8)).toBe('8')
    expect(formatPoints(8.25)).toBe('8,3')
    expect(formatPoints(6.96)).toBe('7')
    expect(formatPoints(0)).toBe('0')
  })

  it('formatTotalScore theo chế độ chấm của đề', () => {
    expect(formatTotalScore(83, true)).toBe('83%')
    expect(formatTotalScore(83, undefined)).toBe('83%')
    expect(formatTotalScore(83, false)).toBe('8,3/10')
    expect(formatTotalScore(100, false)).toBe('10/10')
    expect(formatTotalScore(null, false)).toBe('—')
  })

  it('điểm tổng = trung bình cộng các câu, lưu ×10 làm tròn', () => {
    // 2 câu trắc nghiệm (đúng 10, sai 0) + 2 câu tự luận 7,5 và 8 → (10+0+7.5+8)/4 = 6.375
    const avg = averagePoints([10, 0, 7.5, 8])
    expect(avg).toBeCloseTo(6.375)
    expect(pointsToStoredScore(avg)).toBe(64)
    expect(formatTotalScore(pointsToStoredScore(avg), false)).toBe('6,4/10')
    expect(averagePoints([])).toBe(0)
    expect(pointsToStoredScore(12)).toBe(100)
  })

  it('parseQuestionScore: dấu phẩy, giới hạn [0, max], rỗng → null', () => {
    expect(parseQuestionScore('7,5', 10)).toBe(7.5)
    expect(parseQuestionScore(' 8 ', 10)).toBe(8)
    expect(parseQuestionScore('15', 10)).toBe(10)
    expect(parseQuestionScore('-2', 10)).toBe(0)
    expect(parseQuestionScore('', 10)).toBeNull()
    expect(parseQuestionScore('abc', 10)).toBeNull()
  })
})
