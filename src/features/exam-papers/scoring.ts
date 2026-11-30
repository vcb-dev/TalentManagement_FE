/**
 * Chấm đề thi theo 2 chế độ (`exam_papers.use_criteria_scale`):
 * - true  — tự luận chấm theo thang 3 tiêu chí (%), trắc nghiệm đúng = 100%; điểm bài = TB %.
 * - false — đề thông thường: mỗi câu tối đa 10 điểm (trắc nghiệm đúng được `points` của câu),
 *           giáo viên chấm điểm + nhận xét từng câu; điểm bài = trung bình cộng điểm các câu.
 *
 * `exam_submissions.total_score` luôn là số nguyên 0–100 để dùng chung ngưỡng đạt (%):
 * đề chấm theo điểm lưu điểm tổng ×10 (8,3/10 ↔ 83).
 */

export const MAX_QUESTION_POINTS = 10

/** Điểm thang 10 → "8" | "8,3" (làm tròn 1 chữ số, dấu phẩy thập phân). */
export function formatPoints(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
}

/** Điểm tổng đã lưu (0–100) → nhãn hiển thị: "83%" hoặc "8,3/10". */
export function formatTotalScore(
  totalScore: number | null | undefined,
  useCriteriaScale: boolean | null | undefined
): string {
  if (totalScore == null) return '—'
  return useCriteriaScale === false ? `${formatPoints(totalScore / 10)}/10` : `${totalScore}%`
}

/** Trung bình cộng điểm các câu (thang 10). Đề không có câu nào → 0. */
export function averagePoints(scores: number[]): number {
  if (scores.length === 0) return 0
  return scores.reduce((sum, s) => sum + s, 0) / scores.length
}

/** Điểm tổng thang 10 → giá trị lưu `total_score` (0–100, số nguyên). */
export function pointsToStoredScore(points: number): number {
  return Math.round(Math.min(MAX_QUESTION_POINTS, Math.max(0, points)) * 10)
}

/**
 * Chuỗi người chấm nhập → điểm hợp lệ trong [0, max]; rỗng/không phải số → null.
 * Chấp nhận dấu phẩy thập phân ("7,5").
 */
export function parseQuestionScore(raw: string, max: number): number | null {
  const text = raw.trim().replace(',', '.')
  if (!text) return null
  const value = Number(text)
  if (!Number.isFinite(value)) return null
  return Math.min(max, Math.max(0, value))
}
