import { describe, expect, it } from 'vitest'
import {
  criteriaQuestionScore,
  criteriaScoreItems,
  DEFAULT_GRADING_CRITERIA,
  newCriterionId,
  parseCriteriaDrafts,
  parsedCriteriaInputs,
  readGradingCriteria,
  storedCriteriaScores,
  sumDraftMaxPoints,
  toCriteriaDrafts,
} from '../gradingCriteria'

const THREE = DEFAULT_GRADING_CRITERIA

describe('gradingCriteria', () => {
  it('3 tiêu chí mẫu tổng đúng 10 điểm', () => {
    expect(THREE.reduce((s, c) => s + c.maxPoints, 0)).toBe(10)
  })

  it('readGradingCriteria: đọc từ examQuestions của lịch, bỏ phần tử hỏng', () => {
    expect(readGradingCriteria({ duration: 90, gradingCriteria: [...THREE, { id: 'x' }] })).toEqual(
      THREE
    )
    expect(readGradingCriteria({ duration: 90 })).toEqual([])
    expect(readGradingCriteria(null)).toEqual([])
  })

  it('toCriteriaDrafts / sumDraftMaxPoints: điểm dạng chuỗi dấu phẩy, bỏ ô trống / sai', () => {
    const drafts = toCriteriaDrafts([
      { id: 'a', label: 'A', maxPoints: 4.5 },
      { id: 'b', label: 'B', maxPoints: 5.5 },
    ])
    expect(drafts.map((d) => d.maxPoints)).toEqual(['4,5', '5,5'])
    expect(sumDraftMaxPoints(drafts)).toBe(10)
    expect(sumDraftMaxPoints([...drafts, { id: 'c', label: 'C', maxPoints: 'abc' }])).toBe(10)
  })

  it('newCriterionId: không trùng tiêu chí đang có, đúng định dạng BE nhận', () => {
    const id = newCriterionId(THREE)
    expect(THREE.map((c) => c.id)).not.toContain(id)
    expect(id).toMatch(/^[A-Za-z0-9_-]{1,40}$/)
  })

  it('parseCriteriaDrafts: hợp lệ → danh sách đã chuẩn hoá tên', () => {
    const res = parseCriteriaDrafts([
      { id: 'a', label: '  Đúng   lý thuyết ', maxPoints: '4,5' },
      { id: 'b', label: 'Ví dụ', maxPoints: '5.5' },
    ])
    expect(res).toEqual({
      error: null,
      criteria: [
        { id: 'a', label: 'Đúng lý thuyết', maxPoints: 4.5 },
        { id: 'b', label: 'Ví dụ', maxPoints: 5.5 },
      ],
    })
    expect(parseCriteriaDrafts([])).toEqual({ error: null, criteria: [] })
  })

  it('parseCriteriaDrafts: báo lỗi tên rỗng / trùng, điểm sai, tổng khác 10', () => {
    expect(parseCriteriaDrafts([{ id: 'a', label: ' ', maxPoints: '10' }]).error).toBe(
      'Tiêu chí 1: chưa nhập tên tiêu chí'
    )
    expect(
      parseCriteriaDrafts([
        { id: 'a', label: 'Trình bày', maxPoints: '5' },
        { id: 'b', label: 'trình bày', maxPoints: '5' },
      ]).error
    ).toBe('Tiêu chí "trình bày" bị trùng tên')
    for (const maxPoints of ['', '0', '-1', '10,5', '0,3', 'abc']) {
      expect(parseCriteriaDrafts([{ id: 'a', label: 'A', maxPoints }]).error).toContain(
        'điểm tối đa phải lớn hơn 0'
      )
    }
    expect(
      parseCriteriaDrafts([
        { id: 'a', label: 'A', maxPoints: '4' },
        { id: 'b', label: 'B', maxPoints: '4,5' },
      ]).error
    ).toBe('Tổng điểm tối đa các tiêu chí phải bằng 10 (hiện là 8,5)')
  })

  it('criteriaQuestionScore: đủ mọi tiêu chí → tổng; thiếu → null; kẹp theo điểm tối đa', () => {
    expect(criteriaQuestionScore(THREE, { ly_thuyet: '3,5', thuc_te: '4', trinh_bay: '0,5' })).toBe(
      8
    )
    expect(criteriaQuestionScore(THREE, { ly_thuyet: '3', thuc_te: '4' })).toBeNull()
    expect(criteriaQuestionScore(THREE, { ly_thuyet: '9', thuc_te: '5', trinh_bay: '1' })).toBe(10)
    expect(criteriaQuestionScore([], {})).toBeNull()
  })

  it('parsedCriteriaInputs: chỉ ô đã nhập (lưu nháp dở)', () => {
    expect(parsedCriteriaInputs(THREE, { ly_thuyet: '3', thuc_te: ' ', other: '5' })).toEqual({
      ly_thuyet: 3,
    })
  })

  it('storedCriteriaScores / criteriaScoreItems: đọc điểm đã lưu theo thứ tự tiêu chí của lịch', () => {
    expect(storedCriteriaScores({ score: 7 })).toBeNull()
    expect(storedCriteriaScores({ criteria: ['ly_thuyet'] })).toBeNull()
    const stored = storedCriteriaScores({
      score: 7.5,
      criteriaScores: { trinh_bay: 0.5, ly_thuyet: 3, bad: 'x' },
    })
    expect(stored).toEqual({ trinh_bay: 0.5, ly_thuyet: 3 })
    expect(criteriaScoreItems(THREE, stored).map((i) => [i.label, i.score, i.maxPoints])).toEqual([
      ['Đúng lý thuyết', 3, 4],
      ['Trình bày', 0.5, 1],
    ])
  })
})
