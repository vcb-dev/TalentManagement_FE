import type { z } from 'zod'
import type { examSubmissionApiSchema } from './schemas'

type ExamSubmission = z.infer<typeof examSubmissionApiSchema>

export type SubmissionQuestion = { id: string; stem: string }

/** Lấy `questions` từ bank JSON cũ (`examQuestions`) — có nơi lưu dạng chuỗi JSON. */
function bankQuestions(examQuestions: unknown): SubmissionQuestion[] {
  let parsed: unknown = examQuestions
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed) as unknown
    } catch {
      return []
    }
  }
  if (typeof parsed !== 'object' || parsed === null) return []
  const questions = (parsed as { questions?: unknown }).questions
  if (!Array.isArray(questions)) return []
  return questions.filter(
    (q): q is SubmissionQuestion =>
      typeof q === 'object' &&
      q !== null &&
      typeof (q as SubmissionQuestion).id === 'string' &&
      typeof (q as SubmissionQuestion).stem === 'string'
  )
}

/**
 * Câu hỏi của bài nộp theo đúng thứ tự đề: đề chuẩn (ExamPaper, BE đã sắp theo sortOrder)
 * trước, rồi bank JSON của lịch thi, rồi của lớp. Trùng id thì giữ bản xuất hiện đầu tiên.
 */
export function getSubmissionQuestions(submission: ExamSubmission): SubmissionQuestion[] {
  const all = [
    ...(submission.examPaper?.questions ?? []).map((q) => ({ id: q.id, stem: q.stem })),
    ...bankQuestions(submission.schedule?.examQuestions),
    ...bankQuestions(submission.learningClass?.examQuestions),
  ]
  const seen = new Set<string>()
  return all.filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true)))
}

/**
 * Sắp các câu trả lời theo thứ tự câu hỏi trong đề. `answers` là jsonb nên Postgres trả key
 * theo thứ tự UUID, không phải thứ tự đề. Câu không tìm thấy trong đề xếp cuối, giữ nguyên thứ tự.
 */
export function sortAnswerEntries<T>(
  entries: Array<[string, T]>,
  questions: SubmissionQuestion[]
): Array<[string, T]> {
  const order = new Map(questions.map((q, i) => [q.id, i]))
  return entries
    .map((entry, i) => ({ entry, rank: order.get(entry[0]) ?? questions.length + i }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry)
}
