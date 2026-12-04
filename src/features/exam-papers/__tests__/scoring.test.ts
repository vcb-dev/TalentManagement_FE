import { describe, expect, it } from 'vitest'
import {
  formatPoints,
  formatTotalScore,
  paperMaxPoints,
  parseQuestionScore,
  pointsToStoredScore,
  sumPoints,
} from '../scoring'

describe('scoring', () => {
  it('formatPoints: 1 chữ số thập phân, dấu phẩy, bỏ ",0"', () => {
    expect(formatPoints(8)).toBe('8')
    expect(formatPoints(8.25)).toBe('8,3')
    expect(formatPoints(75.5)).toBe('75,5')
    expect(formatPoints(6.96)).toBe('7')
    expect(formatPoints(0)).toBe('0')
  })

  it('paperMaxPoints: tự luận 10 điểm / câu, trắc nghiệm theo points', () => {
    const tenEssays = Array.from({ length: 10 }, () => ({ type: 'essay', points: 1 }))
    expect(paperMaxPoints(tenEssays)).toBe(100)
    expect(
      paperMaxPoints([
        { type: 'essay', points: 30 },
        { type: 'mcq', points: 4 },
      ])
    ).toBe(14)
    expect(paperMaxPoints([])).toBe(0)
    expect(paperMaxPoints(undefined)).toBe(0)
  })

  it('formatTotalScore theo chế độ chấm của đề', () => {
    expect(formatTotalScore(83, true)).toBe('83%')
    expect(formatTotalScore(83, undefined)).toBe('83%')
    expect(formatTotalScore(83, false, 100)).toBe('83/100')
    expect(formatTotalScore(75.5, false, 100)).toBe('75,5/100')
    expect(formatTotalScore(42, false, 50)).toBe('42/50')
    expect(formatTotalScore(42, false)).toBe('42 điểm')
    expect(formatTotalScore(null, false, 100)).toBe('—')
  })

  it('điểm bài = tổng điểm các câu, lưu làm tròn 1 chữ số và không vượt điểm tối đa', () => {
    // trắc nghiệm đúng 4 + sai 0 + tự luận 7,5 và 8 → 19,5
    const total = sumPoints([4, 0, 7.5, 8])
    expect(total).toBeCloseTo(19.5)
    expect(pointsToStoredScore(total, 24)).toBe(19.5)
    expect(formatTotalScore(pointsToStoredScore(total, 24), false, 24)).toBe('19,5/24')
    expect(sumPoints([])).toBe(0)
    expect(pointsToStoredScore(120, 100)).toBe(100)
    expect(pointsToStoredScore(-3, 100)).toBe(0)
    expect(pointsToStoredScore(8.26, 100)).toBe(8.3)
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
