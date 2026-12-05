import { displayPersonName } from '@/features/manager/gradingDisplay'

/**
 * Người chấm hiển thị ở màn kết quả / danh sách bài.
 * - Lịch có danh sách người chấm (`graderScores`): mọi người chấm mọi bài, điểm bài = trung bình
 *   các lượt đã chấm xong → liệt kê người đã chấm (chưa ai chấm → người trong danh sách).
 * - Lịch cũ: `graderName` = người lưu điểm.
 */
type GraderScoreLike = {
  graderName?: string | null
  status: string
  inGraderList?: boolean
}

function nameOf(s: GraderScoreLike): string {
  return displayPersonName(s.graderName?.trim() || 'Người chấm')
}

export function graderDisplay(sub: {
  graderName?: string | null
  status?: string
  graderScores?: GraderScoreLike[] | null
}): { name: string | null; note: string | null } {
  const scores = sub.graderScores ?? []
  if (scores.length === 0) {
    const name = sub.status === 'started' ? null : sub.graderName?.trim() || null
    return { name: name ? displayPersonName(name) : null, note: null }
  }
  const done = scores.filter((s) => s.status === 'done')
  const listed = scores.filter((s) => s.inGraderList !== false)
  const listedDone = listed.filter((s) => s.status === 'done').length
  const shown = done.length > 0 ? done : listed
  const name = shown.length > 0 ? shown.map(nameOf).join(', ') : null
  if (listed.length > 1 || done.length > 1) {
    if (listed.length > 0 && listedDone < listed.length) {
      return { name, note: `${listedDone}/${listed.length} người đã chấm` }
    }
    return { name, note: `Điểm trung bình của ${done.length} người chấm` }
  }
  return { name, note: done.length === 0 ? 'Chưa chấm' : null }
}

/** Một dòng chữ: "Nguyễn A" hoặc "Nguyễn A, Trần B (1/3 người đã chấm)"; chưa có → "—". */
export function graderLabel(sub: Parameters<typeof graderDisplay>[0]): string {
  const { name, note } = graderDisplay(sub)
  if (!name) return '—'
  return note ? `${name} (${note.charAt(0).toLowerCase()}${note.slice(1)})` : name
}

/**
 * Điểm từng người chấm trên một dòng (file Excel): "An: 80 · Bình: 75,5 (nháp)".
 * Lượt nháp không tính vào điểm trung bình của bài.
 */
export function graderScoresText(
  scores: ReadonlyArray<{ graderName: string | null; status: string; totalScore: number | null }>
): string {
  return scores
    .filter((s) => s.status !== 'pending')
    .map((s) => {
      const name = displayPersonName(s.graderName?.trim() || 'Người chấm')
      const score = s.totalScore == null ? '—' : formatScoreNumber(s.totalScore)
      return `${name}: ${score}${s.status === 'grading' ? ' (nháp)' : ''}`
    })
    .join(' · ')
}

function formatScoreNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',')
}
