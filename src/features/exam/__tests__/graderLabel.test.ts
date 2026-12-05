import { describe, expect, it } from 'vitest'
import { graderDisplay, graderLabel, graderScoresText } from '../graderLabel'

const score = (graderName: string, status: string, inGraderList = true) => ({
  graderName,
  status,
  inGraderList,
})

describe('graderDisplay', () => {
  it('lịch cũ (không có danh sách người chấm) → người lưu điểm', () => {
    expect(graderDisplay({ graderName: 'Bình', status: 'done' })).toEqual({
      name: 'Bình',
      note: null,
    })
    expect(graderDisplay({ graderName: 'Bình', status: 'started' }).name).toBeNull()
  })

  it('1 người chấm', () => {
    expect(graderDisplay({ graderScores: [score('An', 'done')] })).toEqual({
      name: 'An',
      note: null,
    })
    expect(graderDisplay({ graderScores: [score('An', 'pending')] })).toEqual({
      name: 'An',
      note: 'Chưa chấm',
    })
  })

  it('nhiều người: liệt kê người đã chấm + tiến độ', () => {
    const scores = [score('An', 'done'), score('Bình', 'grading'), score('Chi', 'done')]
    expect(graderDisplay({ graderScores: scores })).toEqual({
      name: 'An, Chi',
      note: '2/3 người đã chấm',
    })
    expect(graderLabel({ graderScores: scores })).toBe('An, Chi (2/3 người đã chấm)')
  })

  it('chưa ai chấm → danh sách người chấm', () => {
    expect(
      graderDisplay({ graderScores: [score('An', 'pending'), score('Bình', 'pending')] })
    ).toEqual({
      name: 'An, Bình',
      note: '0/2 người đã chấm',
    })
  })

  it('mọi người đã chấm (hoặc màn học viên chỉ có người đã chấm) → điểm trung bình', () => {
    expect(graderDisplay({ graderScores: [score('An', 'done'), score('Bình', 'done')] })).toEqual({
      name: 'An, Bình',
      note: 'Điểm trung bình của 2 người chấm',
    })
  })

  it('lượt chấm của người đã bị bỏ khỏi danh sách vẫn được liệt kê', () => {
    expect(
      graderDisplay({ graderScores: [score('An', 'pending'), score('Cũ', 'done', false)] })
    ).toEqual({ name: 'Cũ', note: null })
  })

  it('chưa có ai → "—"', () => {
    expect(graderLabel({ status: 'pending' })).toBe('—')
    expect(graderLabel({ graderName: '  ' })).toBe('—')
  })
})

describe('graderScoresText', () => {
  it('điểm từng người, đánh dấu nháp, bỏ người chưa chấm', () => {
    expect(
      graderScoresText([
        { graderName: 'An', status: 'done', totalScore: 80 },
        { graderName: 'Bình', status: 'grading', totalScore: 75.5 },
        { graderName: 'Chi', status: 'pending', totalScore: null },
        { graderName: null, status: 'done', totalScore: 76.666 },
        { graderName: 'PHẠM NGỌC PHA', status: 'done', totalScore: 70 },
      ])
    ).toBe('An: 80 · Bình: 75,5 (nháp) · Người chấm: 76,67 · Phạm Ngọc Pha: 70')
    expect(graderScoresText([])).toBe('')
  })
})
