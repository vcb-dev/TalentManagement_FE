import { foldSearch } from '@/features/checklist/checklistAnswers'
import type { ChecklistFillItem, ChecklistQuestion } from '@/features/checklist/types'
import type { DashboardRoadmapStep } from './dashboardRoadmap'

export type RoadmapStepStatus = 'done' | 'in_progress' | 'not_started'

export type RoadmapProgress = {
  /** Theo id bước; bước không có dòng nào khớp trong phiếu thì không có trong map. */
  statusByStep: ReadonlyMap<string, RoadmapStepStatus>
  /** Phiếu cần mở để điền / sửa trạng thái; `null` = không có phiếu nào nhắc tới lộ trình này. */
  templateId: string | null
}

/** "Lao động tri thức – Tập sự" → "lao dong tri thuc tap su". */
function foldWords(text: string): string {
  return foldSearch(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Cột của lưới tình trạng → trạng thái; cột không nói về tiến độ ("Hài lòng") → `null`. */
export function columnStatus(label: string): RoadmapStepStatus | null {
  const text = foldWords(label)
  if (/^(chua|khong)\b/.test(text)) return 'not_started'
  if (/^dang\b|\bmot phan\b/.test(text)) return 'in_progress'
  if (/^da\b|\bhoan thanh\b/.test(text)) return 'done'
  return null
}

/** Lưới có cột nào cũng đọc được thành trạng thái, vd. Đã hoàn thành / Đang thực hiện / Chưa tham gia. */
function statusColumns(question: ChecklistQuestion): Map<string, RoadmapStepStatus> | null {
  if (question.type !== 'GRID' || !question.options?.length) return null
  const out = new Map<string, RoadmapStepStatus>()
  for (const option of question.options) {
    const status = columnStatus(option.label)
    if (!status) return null
    out.set(option.id, status)
  }
  return out
}

/** Trạng thái các dòng nói về một bước: dòng trùng tên bước, hoặc bắt đầu bằng tên bước. */
function rowStatuses(item: ChecklistFillItem, stepTitle: string): RoadmapStepStatus[] {
  const step = foldWords(stepTitle)
  const out: RoadmapStepStatus[] = []
  for (const question of item.template.questions) {
    const columns = statusColumns(question)
    if (!columns) continue
    const answer = item.response?.answers[question.id]
    const picked = answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {}
    for (const row of question.rows ?? []) {
      const label = foldWords(row.label)
      if (label !== step && !label.startsWith(`${step} `)) continue
      out.push(columns.get(picked[row.id] ?? '') ?? 'not_started')
    }
  }
  return out
}

/** Một bước có nhiều dòng (Lao động tri thức: Tập sự, Biết việc) chỉ xong khi mọi dòng đều xong. */
function combine(statuses: RoadmapStepStatus[]): RoadmapStepStatus {
  if (statuses.every((s) => s === 'done')) return 'done'
  return statuses.every((s) => s === 'not_started') ? 'not_started' : 'in_progress'
}

/**
 * Trạng thái từng bước của lộ trình đào tạo theo phiếu checklist cá nhân nhân sự tự điền. Có nhiều phiếu
 * cùng nhắc tới một bước thì phiếu đang áp dụng thắng phiếu đã ngừng, rồi tới phiếu điền gần nhất.
 */
export function roadmapProgress(
  steps: readonly Pick<DashboardRoadmapStep, 'id' | 'title'>[],
  items: readonly ChecklistFillItem[]
): RoadmapProgress {
  const relevant = items
    .filter((item) => steps.some((step) => rowStatuses(item, step.title).length > 0))
    .sort(
      (a, b) =>
        Number(b.editable) - Number(a.editable) ||
        (b.response?.updatedAt ?? '').localeCompare(a.response?.updatedAt ?? '')
    )
  const statusByStep = new Map<string, RoadmapStepStatus>()
  for (const step of steps) {
    for (const item of relevant) {
      const statuses = item.response ? rowStatuses(item, step.title) : []
      if (statuses.length === 0) continue
      statusByStep.set(step.id, combine(statuses))
      break
    }
  }
  return { statusByStep, templateId: relevant.find((i) => i.editable)?.template.id ?? null }
}
