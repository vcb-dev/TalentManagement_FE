import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import type { examSubmissionApiSchema } from '../schemas'
import { getSubmissionQuestions, sortAnswerEntries } from '../questionStems'

type ExamSubmission = z.infer<typeof examSubmissionApiSchema>

const Q1 = '861cabb4-8188-4acc-9190-817547ef69b7'
const Q2 = '502d6375-7bac-40a2-b8db-3fd252c75f53'
const Q3 = '09d49ade-4266-4b5f-84bc-6e59835579fb'

function submission(overrides: Partial<ExamSubmission>): ExamSubmission {
  return {
    id: 's1',
    userId: 'u1',
    fullName: 'Học viên',
    status: 'pending',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    graderUserIds: [],
    graderScores: [],
    canGrade: true,
    ...overrides,
  }
}

const paperQuestion = (id: string, stem: string, sortOrder: number) => ({
  id,
  type: 'essay' as const,
  stem,
  points: 1,
  sortOrder,
})

describe('getSubmissionQuestions', () => {
  it('lấy câu hỏi của đề chuẩn theo thứ tự BE trả về', () => {
    const sub = submission({
      examPaper: {
        id: '00000000-0000-4000-8000-000000000001',
        code: 'VH01',
        title: 'Đề văn hoá',
        questions: [paperQuestion(Q1, 'Câu một', 0), paperQuestion(Q2, 'Câu hai', 1)],
      },
    })
    expect(getSubmissionQuestions(sub)).toEqual([
      { id: Q1, stem: 'Câu một' },
      { id: Q2, stem: 'Câu hai' },
    ])
  })

  it('đọc bank JSON của lịch thi (kể cả dạng chuỗi) rồi tới bank của lớp, bỏ trùng id', () => {
    const sub = submission({
      schedule: {
        topic: 'Kỳ thi',
        examQuestions: JSON.stringify({ questions: [{ id: 'a', stem: 'Lịch thi A' }] }),
      },
      learningClass: {
        name: 'Lớp',
        examQuestions: {
          questions: [
            { id: 'a', stem: 'Lớp A' },
            { id: 'b', stem: 'Lớp B' },
          ],
        },
      },
    })
    expect(getSubmissionQuestions(sub)).toEqual([
      { id: 'a', stem: 'Lịch thi A' },
      { id: 'b', stem: 'Lớp B' },
    ])
  })

  it('trả mảng rỗng khi bài nộp không có câu hỏi hoặc bank hỏng', () => {
    expect(getSubmissionQuestions(submission({}))).toEqual([])
    expect(
      getSubmissionQuestions(submission({ schedule: { topic: 'x', examQuestions: '{hỏng' } }))
    ).toEqual([])
  })
})

describe('sortAnswerEntries', () => {
  it('sắp câu trả lời theo thứ tự đề thay vì thứ tự key UUID của jsonb', () => {
    const questions = [
      { id: Q1, stem: '1' },
      { id: Q2, stem: '2' },
      { id: Q3, stem: '3' },
    ]
    // jsonb trả key theo UUID: Q3 (09d…) < Q2 (502…) < Q1 (861…)
    const entries: Array<[string, string]> = [
      [Q3, 'trả lời 3'],
      [Q2, 'trả lời 2'],
      [Q1, 'trả lời 1'],
    ]
    expect(sortAnswerEntries(entries, questions).map(([id]) => id)).toEqual([Q1, Q2, Q3])
  })

  it('đẩy câu không có trong đề xuống cuối, giữ nguyên thứ tự gốc của chúng', () => {
    const entries: Array<[string, string]> = [
      ['x', 'lạ 1'],
      [Q2, 'trả lời 2'],
      ['y', 'lạ 2'],
    ]
    expect(sortAnswerEntries(entries, [{ id: Q2, stem: '2' }]).map(([id]) => id)).toEqual([
      Q2,
      'x',
      'y',
    ])
  })
})
