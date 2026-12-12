/**
 * Đề toàn trắc nghiệm được BE chấm xong ngay lúc nộp (điểm + Đạt / Thi lại) — màn làm bài hiện
 * kết quả luôn, kèm số câu đúng thay cho nhận xét của giáo viên.
 */

type GradedSubmission = {
  status: string
  graderName?: string | null
  graderScores?: ReadonlyArray<unknown> | null
}

/** Số câu có điểm > 0 (trắc nghiệm trả lời đúng) trong `grades` của bài nộp. */
export function countCorrectAnswers(grades: unknown, questionIds: readonly string[]): number {
  if (!grades || typeof grades !== 'object' || Array.isArray(grades)) return 0
  const byQuestion = grades as Record<string, { score?: unknown } | null | undefined>
  return questionIds.filter((id) => {
    const score = byQuestion[id]?.score
    return typeof score === 'number' && score > 0
  }).length
}

/**
 * Bài do hệ thống chấm: đề toàn trắc nghiệm, đã chấm xong và chưa có người chấm nào lưu điểm
 * (người chấm chấm lại thì hiện nhận xét của họ như bài thường).
 */
export function isSystemGraded(
  submission: GradedSubmission | null | undefined,
  allMcq: boolean
): boolean {
  return (
    allMcq &&
    submission?.status === 'done' &&
    !submission.graderName &&
    (submission.graderScores?.length ?? 0) === 0
  )
}
