import { describe, expect, it } from 'vitest'
import { buildGraderExportSheets } from '../exportGraderAssignments'
import type { GraderAssignedExport } from '../schemas'

type Submission = GraderAssignedExport['submissions'][number]

function submission(over: Partial<Submission> = {}): Submission {
  return {
    id: 's1',
    scheduleId: 'sch-1',
    examTopic: 'Kiểm tra Văn hoá',
    examDateIso: '2026-12-03',
    examStartTime: '08:00',
    scopeLabel: 'Lớp: Văn hoá 9',
    fullName: 'Nguyễn Văn An',
    employeeIdentifier: 'A100',
    email: 'an@vcb.vn',
    teamName: 'Kim Hoàn',
    paperCode: 'VH01',
    paperTitle: 'Đề Văn hoá',
    useCriteriaScale: false,
    maxPoints: 100,
    status: 'pending',
    startedAt: '2026-12-03T01:00:00.000Z',
    submittedAt: '2026-12-03T01:40:00.000Z',
    totalScore: null,
    passScore: 80,
    outcome: null,
    gradedAt: null,
    graderNote: null,
    graderScores: [],
    fileName: null,
    fileUrl: null,
    questions: [
      {
        order: 1,
        stem: 'Giá trị cốt lõi?',
        type: 'mcq',
        answer: 'Tận tâm',
        score: 10,
        maxScore: 10,
        isCorrect: true,
        criteria: [],
        note: '',
      },
      {
        order: 2,
        stem: 'Trình bày bài học rút ra',
        type: 'essay',
        answer: 'Bài làm dài…',
        score: null,
        maxScore: 10,
        isCorrect: null,
        criteria: [],
        note: '',
      },
    ],
    ...over,
  }
}

function data(subs: Submission[]): GraderAssignedExport {
  return { graderName: 'Lê Thu Hằng', exportedAt: '2026-12-03T08:00:00.000Z', submissions: subs }
}

const headersOf = (sheet: { columns: { header: string }[] }) => sheet.columns.map((c) => c.header)

describe('buildGraderExportSheets', () => {
  it('2 sheet: danh sách bài + câu hỏi & trả lời, tiêu đề có tên người chấm', () => {
    const [list, qa] = buildGraderExportSheets(data([submission()]))
    expect(list?.name).toBe('Danh sách bài')
    expect(list?.title).toContain('LÊ THU HẰNG')
    expect(qa?.name).toBe('Câu hỏi & trả lời')
    expect(list?.rows).toHaveLength(1)
    expect(qa?.rows).toHaveLength(2)
    // Mỗi dòng đủ số cột của header.
    for (const sheet of [list, qa]) {
      for (const row of sheet?.rows ?? []) expect(row).toHaveLength(sheet?.columns.length ?? 0)
    }
  })

  it('dòng câu hỏi: nội dung, câu trả lời, đúng/sai trắc nghiệm, điểm theo thang đề', () => {
    const [, qa] = buildGraderExportSheets(data([submission()]))
    const h = headersOf(qa!)
    const [mcq, essay] = qa!.rows
    expect(mcq?.[h.indexOf('Nội dung câu hỏi')]).toBe('Giá trị cốt lõi?')
    expect(mcq?.[h.indexOf('Câu trả lời')]).toBe('Tận tâm')
    expect(mcq?.[h.indexOf('Đúng / Sai')]).toBe('Đúng')
    expect(mcq?.[h.indexOf('Điểm câu')]).toBe('10/10')
    expect(essay?.[h.indexOf('Loại câu')]).toBe('Tự luận')
    expect(essay?.[h.indexOf('Đúng / Sai')]).toBe('')
    expect(essay?.[h.indexOf('Điểm câu')]).toBe('')
  })

  it('không có đáp án đúng trong file của người chấm', () => {
    const [, qa] = buildGraderExportSheets(data([submission()]))
    expect(headersOf(qa!)).not.toContain('Đáp án đúng')
  })

  it('câu bỏ trống / bài nộp file được ghi rõ', () => {
    const blank = submission({
      questions: [{ ...submission().questions[1]!, answer: '  ' }],
    })
    const file = submission({
      id: 's2',
      fullName: 'Trần Bình',
      fileUrl: 'https://x/file.pdf',
      fileName: 'bai.pdf',
      questions: [{ ...submission().questions[1]!, answer: '' }],
    })
    const [list, qa] = buildGraderExportSheets(data([blank, file]))
    const h = headersOf(qa!)
    expect(qa!.rows[0]?.[h.indexOf('Câu trả lời')]).toBe('(Bỏ trống)')
    expect(String(qa!.rows[1]?.[h.indexOf('Câu trả lời')])).toContain('dạng file')
    const lh = headersOf(list!)
    expect(list!.rows[1]?.[lh.indexOf('File bài làm')]).toEqual({
      text: 'bai.pdf',
      hyperlink: 'https://x/file.pdf',
    })
  })

  it('điểm tổng theo thang của đề; nhóm nền theo bài (câu hỏi) và theo kỳ thi (danh sách)', () => {
    const graded = submission({
      status: 'done',
      totalScore: 83,
      outcome: 'DAT',
      graderScores: [
        { graderName: 'An', status: 'done', totalScore: 86 },
        { graderName: 'Bình', status: 'done', totalScore: 80 },
        { graderName: 'Chi', status: 'grading', totalScore: 40 },
      ],
    })
    const other = submission({
      id: 's2',
      scheduleId: 'sch-2',
      useCriteriaScale: true,
      totalScore: 75,
    })
    const [list, qa] = buildGraderExportSheets(data([graded, other]))
    const lh = headersOf(list!)
    expect(list!.rows[0]?.[lh.indexOf('Điểm (TB)')]).toBe('83/100')
    expect(list!.rows[0]?.[lh.indexOf('Kết quả')]).toBe('Đạt')
    expect(list!.rows[0]?.[lh.indexOf('Điểm từng người chấm')]).toBe(
      'An: 86 · Bình: 80 · Chi: 40 (nháp)'
    )
    expect(list!.rows[1]?.[lh.indexOf('Điểm (TB)')]).toBe('75%')
    expect(list!.rows[1]?.[lh.indexOf('Điểm từng người chấm')]).toBe('')
    expect(list!.rowGroups).toEqual([0, 1])
    expect(qa!.rowGroups).toEqual([0, 0, 1, 1])
    // Câu hỏi của cùng một bài mang cùng "STT bài" với sheet danh sách.
    expect(qa!.rows.map((r) => r[0])).toEqual([1, 1, 2, 2])
  })
})
