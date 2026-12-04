import { describe, expect, it } from 'vitest'
import { graderDisplay, graderLabel } from '../graderLabel'

describe('graderDisplay', () => {
  it('ưu tiên người được phân', () => {
    expect(graderDisplay({ assignedGraderName: 'An', graderName: 'An', status: 'done' })).toEqual({
      name: 'An',
      note: null,
    })
    expect(graderDisplay({ assignedGraderName: 'An', status: 'pending' })).toEqual({
      name: 'An',
      note: null,
    })
  })

  it('người khác chấm thay → ghi chú', () => {
    expect(graderDisplay({ assignedGraderName: 'An', graderName: 'Bình', status: 'done' })).toEqual(
      { name: 'An', note: 'Chấm thay: Bình' }
    )
    expect(graderLabel({ assignedGraderName: 'An', graderName: 'Bình', status: 'done' })).toBe(
      'An (chấm thay: Bình)'
    )
  })

  it('lịch cũ chưa chia bài → người thực tế chấm', () => {
    expect(graderDisplay({ graderName: 'Bình', status: 'done' })).toEqual({
      name: 'Bình',
      note: null,
    })
  })

  it('chưa có ai → "—"', () => {
    expect(graderLabel({ status: 'pending' })).toBe('—')
    expect(graderLabel({ assignedGraderName: '  ', graderName: null })).toBe('—')
  })
})
