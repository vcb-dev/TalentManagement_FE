/**
 * Chấm đề thi theo 2 chế độ (`exam_papers.use_criteria_scale`):
 * - true  — tự luận chấm theo thang 3 tiêu chí (%), trắc nghiệm đúng = 100%; điểm bài = TB %.
 *           `total_score` là % (0–100).
 * - false — đề thông thường: mỗi câu tự luận tối đa 10 điểm (trắc nghiệm đúng được `points`),
 *           giáo viên chấm điểm + nhận xét từng câu; điểm bài = TỔNG điểm các câu.
 *           `total_score` lưu đúng tổng điểm (có thể lẻ, vd 75,5); điểm tối đa = `paperMaxPoints`.
 */

export const MAX_QUESTION_POINTS = 10

/** Điểm → "8" | "8,3" | "75,5" (làm tròn 1 chữ số, dấu phẩy thập phân). */
export function formatPoints(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
}

/** Tổng điểm tối đa của đề chấm theo điểm: tự luận 10 điểm / câu, trắc nghiệm theo `points`. */
export function paperMaxPoints(
  questions: ReadonlyArray<{ type: string; points?: number | null }> | null | undefined
): number {
  return (questions ?? []).reduce(
    (sum, q) => sum + (q.type === 'essay' ? MAX_QUESTION_POINTS : Math.max(0, q.points ?? 0)),
    0
  )
}

/** Điểm tối đa của đề gắn với bài nộp: BE tính sẵn (`maxPoints`) hoặc tính từ danh sách câu hỏi. */
export function examPaperMaxPoints(
  paper:
    | {
        maxPoints?: number | null
        questions?: ReadonlyArray<{ type: string; points?: number | null }> | null
      }
    | null
    | undefined
): number | null {
  if (!paper) return null
  if (paper.maxPoints != null) return paper.maxPoints
  const max = paperMaxPoints(paper.questions)
  return max > 0 ? max : null
}

/**
 * Điểm tổng đã lưu → nhãn hiển thị: thang tiêu chí "83%"; đề chấm theo điểm "75,5/100"
 * (mẫu số = điểm tối đa của đề; không biết thì "75,5 điểm").
 */
export function formatTotalScore(
  totalScore: number | null | undefined,
  useCriteriaScale: boolean | null | undefined,
  maxPoints?: number | null
): string {
  if (totalScore == null) return '—'
  if (useCriteriaScale === false) {
    return maxPoints && maxPoints > 0
      ? `${formatPoints(totalScore)}/${formatPoints(maxPoints)}`
      : `${formatPoints(totalScore)} điểm`
  }
  return `${Math.round(totalScore)}%`
}

/** Tổng điểm các câu. */
export function sumPoints(scores: number[]): number {
  return scores.reduce((sum, s) => sum + s, 0)
}

/** Tổng điểm → giá trị lưu `total_score`: giới hạn [0, max], làm tròn 1 chữ số thập phân. */
export function pointsToStoredScore(points: number, maxPoints: number): number {
  const clamped = Math.min(Math.max(0, maxPoints), Math.max(0, points))
  return Math.round(clamped * 10) / 10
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
