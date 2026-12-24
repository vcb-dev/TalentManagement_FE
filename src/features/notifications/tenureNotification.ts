import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import type { TenureMilestone } from '@/features/hr-admin/schemas'

const PROBATION_CONTRACT = 'Full-time thử việc'

/** Khoá "đã xem": HR sửa ngày vào làm thì mốc đổi và thông báo được coi là mới. */
export function milestoneKey(m: Pick<TenureMilestone, 'id' | 'reachedAt'>): string {
  return `${m.id}:${m.reachedAt}`
}

export function reachedLabel(reachedAt: string, today: Date): string {
  const days = differenceInCalendarDays(today, parseISO(reachedAt))
  if (days <= 0) return 'Hôm nay'
  return days === 1 ? 'Hôm qua' : `${days} ngày trước`
}

export function milestoneDetail(m: TenureMilestone): string {
  const place = m.teamNames[0]?.trim() || m.departmentName?.trim()
  const started = `Vào làm ${format(parseISO(m.startDate), 'dd/MM/yyyy')}`
  return place ? `${started} · ${place}` : started
}

/** Đủ 3 tháng mà hợp đồng vẫn là thử việc → HR cần xử lý. */
export function stillOnProbation(m: Pick<TenureMilestone, 'teamPosition'>): boolean {
  return m.teamPosition === PROBATION_CONTRACT
}
