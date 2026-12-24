import { Link } from '@tanstack/react-router'
import { Bell, BellOff } from 'lucide-react'
import { useState } from 'react'
import { EmployeeAvatar } from '@/components/shared/EmployeeAvatar'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTenureMilestones } from '@/features/hr-admin/hooks'
import { usePermission } from '@/hooks/usePermission'
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import { useSeenNotifications } from './seenStore'
import { milestoneDetail, milestoneKey, reachedLabel, stillOnProbation } from './tenureNotification'

/** Chuông trên thanh đầu trang — hiện báo nhân sự vừa đủ 3 tháng cho người quản lý hồ sơ nhân sự. */
export function NotificationBell() {
  const userId = useAuthStore((s) => s.user?.id)
  const { canId } = usePermission()
  const { data, refetch } = useTenureMilestones(canId('hr.employees.edit'))
  const seenKeys = useSeenNotifications((s) => (userId ? s.seen[userId] : undefined))
  const markSeen = useSeenNotifications((s) => s.markSeen)
  const [open, setOpen] = useState(false)

  const milestones = data?.data ?? []
  const isUnread = (key: string) => !seenKeys?.includes(key)
  const unread = milestones.filter((m) => isUnread(milestoneKey(m))).length

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      if (canId('hr.employees.edit')) void refetch()
      return
    }
    // Đánh dấu khi đóng để lúc đang xem vẫn phân biệt được đâu là thông báo mới.
    if (userId && data) markSeen(userId, milestones.map(milestoneKey))
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative shrink-0 text-white/85 hover:bg-white/12 hover:text-white"
          aria-label={unread > 0 ? `Thông báo, ${unread} mới` : 'Thông báo'}
        >
          <Bell className="h-5 w-5" strokeWidth={2} />
          {unread > 0 ? (
            <span className="absolute right-0.5 top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-[#005236]">
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={12}
        className="flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0"
      >
        <div className="shrink-0 border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Thông báo</p>
          {data && milestones.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              Nhân sự đủ {data.months} tháng làm việc trong {data.windowDays} ngày qua
            </p>
          ) : null}
        </div>

        {data && milestones.length > 0 ? (
          <ul className="min-h-0 flex-1 divide-y divide-border/70 overflow-y-auto overscroll-contain">
            {milestones.map((m) => {
              const isNew = isUnread(milestoneKey(m))
              return (
                <li key={milestoneKey(m)}>
                  <Link
                    to="/hr-admin/$employeeId"
                    params={{ employeeId: m.id }}
                    onClick={() => handleOpenChange(false)}
                    className={cn(
                      'flex items-start gap-3 px-4 py-3 !no-underline transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none',
                      isNew && 'bg-button/5'
                    )}
                  >
                    <EmployeeAvatar
                      name={m.name}
                      photoUrl={resolvePublicAssetUrl(m.avatarUrl)}
                      fallbackClassName="bg-button/10 text-button"
                      className="size-9 shadow-none ring-0"
                    />
                    <span className="min-w-0 flex-1 text-sm leading-snug text-foreground">
                      <span className="font-semibold">{m.name}</span> đã làm đủ {data.months} tháng
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {milestoneDetail(m)}
                      </span>
                      {stillOnProbation(m) ? (
                        <span className="mt-1.5 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                          Hợp đồng vẫn là thử việc
                        </span>
                      ) : null}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5 text-xs text-muted-foreground">
                      {reachedLabel(m.reachedAt, new Date())}
                      {isNew ? (
                        <span className="size-2 rounded-full bg-button" aria-label="Mới" />
                      ) : null}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <BellOff className="h-8 w-8 text-muted-foreground/50" aria-hidden />
            <p className="text-sm text-muted-foreground">Bạn chưa có thông báo mới</p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
