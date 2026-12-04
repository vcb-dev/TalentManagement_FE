/**
 * Người chấm hiển thị ở màn kết quả / danh sách bài.
 * - `assignedGraderName`: người được hệ thống chia bài (chia đều ngẫu nhiên giữa các người chấm).
 * - `graderName`: người thực tế bấm lưu điểm (admin có thể chấm thay).
 * Ưu tiên người được phân; nếu người khác đã chấm thay thì ghi chú thêm.
 */
export function graderDisplay(sub: {
  assignedGraderName?: string | null
  graderName?: string | null
  status?: string
}): { name: string | null; note: string | null } {
  const assigned = sub.assignedGraderName?.trim() || null
  const actual = sub.status === 'started' ? null : sub.graderName?.trim() || null
  if (!assigned) return { name: actual, note: null }
  if (actual && actual !== assigned) return { name: assigned, note: `Chấm thay: ${actual}` }
  return { name: assigned, note: null }
}

/** Một dòng chữ: "Nguyễn A" hoặc "Nguyễn A (chấm thay: Trần B)"; chưa có → "—". */
export function graderLabel(sub: Parameters<typeof graderDisplay>[0]): string {
  const { name, note } = graderDisplay(sub)
  if (!name) return '—'
  return note ? `${name} (${note.charAt(0).toLowerCase()}${note.slice(1)})` : name
}
