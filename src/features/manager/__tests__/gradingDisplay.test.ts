import { describe, expect, it } from 'vitest'
import { displayPersonName, gradingProgress, splitVisible } from '../gradingDisplay'

describe('displayPersonName', () => {
  it('chuyển tên viết HOA toàn bộ sang viết hoa chữ đầu', () => {
    expect(displayPersonName('PHẠM NGỌC PHA')).toBe('Phạm Ngọc Pha')
    expect(displayPersonName('BÙI ĐỨC  THIỆN ')).toBe('Bùi Đức Thiện')
  })

  it('giữ nguyên tên đã viết đúng hoặc không có chữ', () => {
    expect(displayPersonName('Bùi Duy Cương')).toBe('Bùi Duy Cương')
    expect(displayPersonName('Admin - Quản trị')).toBe('Admin - Quản trị')
    expect(displayPersonName('—')).toBe('—')
  })
})

describe('splitVisible', () => {
  it('không cắt khi chỉ dư 1 mục', () => {
    expect(splitVisible([1, 2, 3, 4], 3)).toEqual({ shown: [1, 2, 3, 4], rest: [] })
  })

  it('gom phần dư vào rest', () => {
    expect(splitVisible([1, 2, 3, 4, 5, 6, 7], 3)).toEqual({ shown: [1, 2, 3], rest: [4, 5, 6, 7] })
  })
})

describe('gradingProgress', () => {
  it('đếm bài đã chấm = tổng − chờ chấm − nháp', () => {
    expect(gradingProgress({ total: 28, pending: 20, drafts: 1 })).toEqual({
      graded: 7,
      percent: 25,
    })
  })

  it('không có bài → 0%', () => {
    expect(gradingProgress({ total: 0, pending: 0, drafts: 0 })).toEqual({ graded: 0, percent: 0 })
  })
})
