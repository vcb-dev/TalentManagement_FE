import { ArrowRight } from 'lucide-react'
import { useEmployeeOrgChanges } from '@/features/hr-admin/hooks'
import { ProfileCard, profileLinkButtonClass } from '@/features/profile/components/ProfileLayout'
import { cn } from '@/lib/utils'

function displayValue(value: string | null) {
  return value?.trim() ? value : 'Chưa chọn'
}

export function OrgChangeHistory({
  employeeId,
  limit,
  onViewAll,
}: {
  employeeId: string
  limit?: number
  onViewAll?: () => void
}) {
  const query = useEmployeeOrgChanges(employeeId)
  const rows = query.data ?? []
  const shown = limit ? rows.slice(0, limit) : rows
  const truncated = limit != null && rows.length > limit

  return (
    <ProfileCard
      title="Lịch sử thay đổi tổ chức"
      description="Phòng ban, nhóm, vị trí chuyên môn"
      action={
        truncated && onViewAll ? (
          <button type="button" className={profileLinkButtonClass} onClick={onViewAll}>
            Xem tất cả ({rows.length})
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        ) : null
      }
    >
      {query.isLoading ? <p className="text-sm text-slate-500">Đang tải lịch sử…</p> : null}
      {query.isError ? (
        <p className="text-sm text-destructive">Không tải được lịch sử thay đổi.</p>
      ) : null}
      {query.data && rows.length === 0 ? (
        <p className="text-sm text-slate-500">Chưa có thay đổi.</p>
      ) : null}
      {shown.length > 0 ? (
        <ol className="flex flex-col">
          {shown.map((row, i) => (
            <li
              key={row.id}
              className={cn(
                'relative grid grid-cols-[16px_1fr] gap-3',
                i < shown.length - 1 && 'pb-4'
              )}
            >
              {i < shown.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute left-[7px] top-4 h-[calc(100%-8px)] w-px bg-slate-200 dark:bg-slate-700"
                />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  'relative mt-1.5 size-2.5 justify-self-center rounded-full',
                  i === 0
                    ? 'bg-[#006C49] ring-[3px] ring-[#006C49]/15'
                    : 'bg-slate-300 dark:bg-slate-600'
                )}
              />
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {new Date(row.changedAt).toLocaleString('vi-VN')} ·{' '}
                  {row.changedByName ?? 'Không rõ người đổi'}
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {row.fieldLabel}: {displayValue(row.fromLabel)} → {displayValue(row.toLabel)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </ProfileCard>
  )
}
