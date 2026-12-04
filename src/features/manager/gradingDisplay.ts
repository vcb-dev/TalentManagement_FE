/**
 * Hiển thị gọn cho màn "Chấm bài thi": tên người viết HOA toàn bộ → viết hoa chữ đầu,
 * và danh sách dài (phòng ban, team, người chấm) → vài mục đầu + "+N".
 */

/** "PHẠM NGỌC PHA" → "Phạm Ngọc Pha"; tên đã viết thường/hoa đúng thì giữ nguyên. */
export function displayPersonName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const hasLetters = trimmed.toLocaleLowerCase('vi') !== trimmed.toLocaleUpperCase('vi')
  if (!hasLetters || trimmed !== trimmed.toLocaleUpperCase('vi')) return trimmed
  return trimmed
    .toLocaleLowerCase('vi')
    .split(' ')
    .map((word) => word.charAt(0).toLocaleUpperCase('vi') + word.slice(1))
    .join(' ')
}

/** Tách `max` mục đầu để hiện, phần còn lại gom vào "+N" (không để "+1" — hiện luôn mục đó). */
export function splitVisible<T>(items: T[], max: number): { shown: T[]; rest: T[] } {
  if (items.length <= max + 1) return { shown: items, rest: [] }
  return { shown: items.slice(0, max), rest: items.slice(max) }
}

/** Tiến độ chấm của một lịch thi: số bài đã chấm xong và % (làm tròn). */
export function gradingProgress(row: { total: number; pending: number; drafts: number }): {
  graded: number
  percent: number
} {
  const graded = Math.max(0, row.total - row.pending - row.drafts)
  return { graded, percent: row.total > 0 ? Math.round((graded / row.total) * 100) : 0 }
}
