import { formatPoints, MAX_QUESTION_POINTS, parseQuestionScore } from './scoring'

/**
 * Tiêu chí chấm của lịch thi (`examQuestions.gradingCriteria`) — người tạo lịch thêm / sửa / xoá
 * tiêu chí và điểm tối đa từng tiêu chí. Ở đề chấm theo điểm, mỗi câu tự luận chấm điểm từng tiêu
 * chí; điểm câu = tổng các tiêu chí, lưu `grades[qId] = { score, criteriaScores: { [id]: điểm } }`.
 *
 * Tổng điểm tối đa các tiêu chí luôn = 10 (điểm tối đa một câu tự luận) nên tổng điểm bài, điểm tối
 * đa của đề và ngưỡng đạt không đổi. Danh sách rỗng = chấm thẳng điểm câu 0–10.
 */
export type GradingCriterion = { id: string; label: string; maxPoints: number }

/** Một dòng tiêu chí đang sửa trong form — điểm tối đa giữ dạng chuỗi để gõ được "4,5". */
export type GradingCriterionDraft = { id: string; label: string; maxPoints: string }

export const GRADING_CRITERIA_TOTAL_POINTS = MAX_QUESTION_POINTS
export const MAX_GRADING_CRITERIA = 10

/** 3 tiêu chí mẫu — quy từ thang % cũ (40 / 50 / 10) sang điểm trên 10. */
export const DEFAULT_GRADING_CRITERIA: GradingCriterion[] = [
  { id: 'ly_thuyet', label: 'Đúng lý thuyết', maxPoints: 4 },
  { id: 'thuc_te', label: 'Ví dụ thực tế', maxPoints: 5 },
  { id: 'trinh_bay', label: 'Trình bày', maxPoints: 1 },
]

/** Tiêu chí chấm đã lưu trong `examQuestions` của lịch thi (bỏ phần tử hỏng); không có → []. */
export function readGradingCriteria(examQuestions: unknown): GradingCriterion[] {
  if (!examQuestions || typeof examQuestions !== 'object' || Array.isArray(examQuestions)) return []
  const list = (examQuestions as { gradingCriteria?: unknown }).gradingCriteria
  if (!Array.isArray(list)) return []
  return list.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const { id, label, maxPoints } = item as Record<string, unknown>
    return typeof id === 'string' && typeof label === 'string' && typeof maxPoints === 'number'
      ? [{ id, label, maxPoints }]
      : []
  })
}

export function toCriteriaDrafts(criteria: readonly GradingCriterion[]): GradingCriterionDraft[] {
  return criteria.map((c) => ({ id: c.id, label: c.label, maxPoints: formatPoints(c.maxPoints) }))
}

/** Mã tiêu chí mới, không trùng các tiêu chí đang có (giữ nguyên khi đổi tên → điểm không lệch). */
export function newCriterionId(existing: ReadonlyArray<{ id: string }>): string {
  const taken = new Set(existing.map((c) => c.id))
  for (let n = existing.length + 1; ; n++) {
    const id = `tc_${n}_${Math.random().toString(36).slice(2, 6)}`
    if (!taken.has(id)) return id
  }
}

/** "4,5" → 4.5; rỗng / không phải số → null. */
export function parseMaxPoints(raw: string): number | null {
  const text = raw.trim().replace(',', '.')
  if (!text) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

/** Tổng điểm tối đa các dòng đang nhập (bỏ dòng chưa nhập / sai). */
export function sumDraftMaxPoints(drafts: readonly GradingCriterionDraft[]): number {
  return drafts.reduce((sum, d) => sum + Math.max(0, parseMaxPoints(d.maxPoints) ?? 0), 0)
}

function isHalfStep(value: number): boolean {
  return Math.abs(value * 2 - Math.round(value * 2)) < 1e-9
}

/**
 * Form → danh sách gửi BE, hoặc lỗi đầu tiên (cùng luật với BE): tên không rỗng / không trùng,
 * điểm tối đa > 0, ≤ 10, bội số 0,5; tổng = 10; tối đa 10 tiêu chí.
 */
export function parseCriteriaDrafts(
  drafts: readonly GradingCriterionDraft[]
): { criteria: GradingCriterion[]; error: null } | { criteria: null; error: string } {
  const fail = (error: string) => ({ criteria: null, error }) as const
  if (drafts.length > MAX_GRADING_CRITERIA)
    return fail(`Tối đa ${MAX_GRADING_CRITERIA} tiêu chí chấm`)
  const labels = new Set<string>()
  const criteria: GradingCriterion[] = []
  for (const [i, d] of drafts.entries()) {
    const label = d.label.trim().replace(/\s+/g, ' ')
    if (!label) return fail(`Tiêu chí ${i + 1}: chưa nhập tên tiêu chí`)
    const key = label.toLocaleLowerCase('vi')
    if (labels.has(key)) return fail(`Tiêu chí "${label}" bị trùng tên`)
    labels.add(key)
    const maxPoints = parseMaxPoints(d.maxPoints)
    if (
      maxPoints == null ||
      maxPoints <= 0 ||
      maxPoints > GRADING_CRITERIA_TOTAL_POINTS ||
      !isHalfStep(maxPoints)
    ) {
      return fail(
        `Tiêu chí "${label}": điểm tối đa phải lớn hơn 0, không quá ${GRADING_CRITERIA_TOTAL_POINTS} và là bội số của 0,5`
      )
    }
    criteria.push({ id: d.id, label, maxPoints })
  }
  if (criteria.length > 0) {
    const halfSteps = criteria.reduce((sum, c) => sum + Math.round(c.maxPoints * 2), 0)
    if (halfSteps !== GRADING_CRITERIA_TOTAL_POINTS * 2) {
      return fail(
        `Tổng điểm tối đa các tiêu chí phải bằng ${GRADING_CRITERIA_TOTAL_POINTS} (hiện là ${formatPoints(halfSteps / 2)})`
      )
    }
  }
  return { criteria, error: null }
}

/** Điểm từng tiêu chí đã lưu của một câu (`grades[qId].criteriaScores`); không có → null. */
export function storedCriteriaScores(grade: unknown): Record<string, number> | null {
  if (!grade || typeof grade !== 'object') return null
  const raw = (grade as { criteriaScores?: unknown }).criteriaScores
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out: Record<string, number> = {}
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[id] = v
  }
  return out
}

/**
 * Điểm câu từ ô nhập từng tiêu chí: đủ mọi tiêu chí → tổng (làm tròn 2 chữ số); thiếu → null.
 * Giá trị ngoài [0, max] được kẹp lại.
 */
export function criteriaQuestionScore(
  criteria: readonly GradingCriterion[],
  inputs: Readonly<Record<string, string>>
): number | null {
  if (criteria.length === 0) return null
  let sum = 0
  for (const c of criteria) {
    const v = parseQuestionScore(inputs[c.id] ?? '', c.maxPoints)
    if (v == null) return null
    sum += v
  }
  return Math.round(sum * 100) / 100
}

/** Điểm các tiêu chí đã nhập (bỏ ô trống) — lưu được cả khi chấm nháp dở. */
export function parsedCriteriaInputs(
  criteria: readonly GradingCriterion[],
  inputs: Readonly<Record<string, string>>
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const c of criteria) {
    const v = parseQuestionScore(inputs[c.id] ?? '', c.maxPoints)
    if (v != null) out[c.id] = v
  }
  return out
}

/** Điểm từng tiêu chí → dòng hiển thị theo thứ tự tiêu chí của lịch (bỏ tiêu chí chưa có điểm). */
export function criteriaScoreItems(
  criteria: readonly GradingCriterion[],
  scores: Readonly<Record<string, number>> | null
): Array<{ id: string; label: string; score: number; maxPoints: number }> {
  if (!scores) return []
  return criteria.flatMap((c) => {
    const score = scores[c.id]
    return typeof score === 'number'
      ? [{ id: c.id, label: c.label, score, maxPoints: c.maxPoints }]
      : []
  })
}
