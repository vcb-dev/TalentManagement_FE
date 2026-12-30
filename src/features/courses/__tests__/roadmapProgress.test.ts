import { describe, expect, it } from 'vitest'
import type { ChecklistAnswers, ChecklistFillItem } from '@/features/checklist/types'
import { columnStatus, roadmapProgress } from '../roadmapProgress'

const STEPS = [
  { id: 'p1', title: 'Đào tạo Hội nhập' },
  { id: 'p2', title: 'Đào tạo Phòng ban' },
  { id: 'p3', title: 'Đào tạo Sản phẩm' },
  { id: 'p4', title: 'Lao động tri thức' },
]

/** Lưới thật trong phiếu "Nhân sự tự đánh giá". */
const GRID = {
  id: 'q_dao_tao',
  type: 'GRID' as const,
  title: 'Tình trạng hoàn thành các chương trình đào tạo',
  description: null,
  required: true,
  options: [
    { id: 'tt_1', label: 'Đã hoàn thành' },
    { id: 'tt_2', label: 'Đang thực hiện' },
    { id: 'tt_3', label: 'Chưa tham gia' },
  ],
  rows: [
    { id: 'dt_1', label: 'Đào tạo Hội nhập' },
    { id: 'dt_2', label: 'Đào tạo Sản phẩm' },
    { id: 'dt_3', label: 'Đào tạo Phòng ban' },
    { id: 'dt_4', label: 'Lao động tri thức – Tập sự' },
    { id: 'dt_5', label: 'Lao động tri thức – Biết việc' },
  ],
}

function item(
  id: string,
  grid: Record<string, string> | null,
  opts: { editable?: boolean; updatedAt?: string; questions?: (typeof GRID)[] } = {}
): ChecklistFillItem {
  return {
    template: {
      id,
      title: id,
      description: null,
      kind: 'SELF',
      isActive: true,
      questions: opts.questions ?? [GRID],
    },
    editable: opts.editable ?? true,
    response: grid && {
      answers: { q_dao_tao: grid } as ChecklistAnswers,
      updatedAt: opts.updatedAt ?? '2026-12-01T00:00:00.000Z',
    },
  }
}

const statuses = (items: ChecklistFillItem[]) =>
  Object.fromEntries(roadmapProgress(STEPS, items).statusByStep)

describe('columnStatus', () => {
  it('reads the status wording, checking "chưa" before "hoàn thành"', () => {
    expect(columnStatus('Đã hoàn thành')).toBe('done')
    expect(columnStatus('Hoàn thành')).toBe('done')
    expect(columnStatus('Đang thực hiện')).toBe('in_progress')
    expect(columnStatus('Chưa hoàn thành')).toBe('not_started')
    expect(columnStatus('Chưa tham gia')).toBe('not_started')
    expect(columnStatus('Hài lòng')).toBeNull()
  })
})

describe('roadmapProgress', () => {
  it('maps each row to its step by name, not by position', () => {
    expect(
      statuses([
        item('a', { dt_1: 'tt_1', dt_2: 'tt_3', dt_3: 'tt_2', dt_4: 'tt_1', dt_5: 'tt_1' }),
      ])
    ).toEqual({ p1: 'done', p2: 'in_progress', p3: 'not_started', p4: 'done' })
  })

  it('a step with several rows is done only when every row is done', () => {
    const of = (dt_4: string, dt_5: string) => statuses([item('a', { dt_4, dt_5 })]).p4
    expect(of('tt_1', 'tt_3')).toBe('in_progress')
    expect(of('tt_2', 'tt_3')).toBe('in_progress')
    expect(of('tt_3', 'tt_3')).toBe('not_started')
  })

  it('has no status before the form is filled, but points to the form to fill', () => {
    const progress = roadmapProgress(STEPS, [item('a', null)])
    expect(progress.statusByStep.size).toBe(0)
    expect(progress.templateId).toBe('a')
  })

  it('prefers a form still in use, then the most recently filled one', () => {
    const stopped = item('old', { dt_1: 'tt_3' }, { editable: false, updatedAt: '2026-12-20' })
    const older = item('b', { dt_1: 'tt_2' }, { updatedAt: '2026-12-02' })
    const newer = item('c', { dt_1: 'tt_1' }, { updatedAt: '2026-12-10' })
    expect(statuses([stopped, older, newer]).p1).toBe('done')
    expect(statuses([stopped, item('d', null)]).p1).toBe('not_started')
  })

  it('ignores forms that do not track these courses', () => {
    const rating = {
      ...GRID,
      options: [
        { id: 'tt_1', label: 'Hài lòng' },
        { id: 'tt_2', label: 'Chưa hài lòng' },
      ],
    }
    const progress = roadmapProgress(STEPS, [item('a', { dt_1: 'tt_1' }, { questions: [rating] })])
    expect(progress).toEqual({ statusByStep: new Map(), templateId: null })
  })
})
