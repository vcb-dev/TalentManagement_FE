import { describe, expect, it } from 'vitest'
import { countCorrectAnswers, isSystemGraded } from '../autoGradedResult'

describe('countCorrectAnswers', () => {
  it('đếm câu có điểm > 0 trong danh sách câu của đề', () => {
    const grades = {
      q1: { score: 1, auto: true },
      q2: { score: 0, auto: true },
      q3: { score: 4, auto: true },
      other: { score: 1 },
    }
    expect(countCorrectAnswers(grades, ['q1', 'q2', 'q3', 'q4'])).toBe(2)
  })

  it('grades rỗng / sai kiểu → 0', () => {
    expect(countCorrectAnswers(null, ['q1'])).toBe(0)
    expect(countCorrectAnswers([], ['q1'])).toBe(0)
    expect(countCorrectAnswers({ q1: { score: '1' } }, ['q1'])).toBe(0)
  })
})

describe('isSystemGraded', () => {
  it('đề toàn trắc nghiệm, đã chấm, chưa có người chấm → hệ thống chấm', () => {
    expect(isSystemGraded({ status: 'done', graderName: null, graderScores: [] }, true)).toBe(true)
    // Phản hồi POST /exams/submit không kèm graderName / graderScores.
    expect(isSystemGraded({ status: 'done' }, true)).toBe(true)
  })

  it('chưa chấm, có người chấm lưu điểm, hoặc đề có tự luận → không phải', () => {
    expect(isSystemGraded({ status: 'pending' }, true)).toBe(false)
    expect(isSystemGraded({ status: 'done', graderName: 'Phạm Ngọc Pha' }, true)).toBe(false)
    expect(isSystemGraded({ status: 'done', graderScores: [{}] }, true)).toBe(false)
    expect(isSystemGraded({ status: 'done' }, false)).toBe(false)
    expect(isSystemGraded(null, true)).toBe(false)
  })
})
