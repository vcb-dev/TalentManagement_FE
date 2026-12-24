import { Link } from '@tanstack/react-router'
import type { OverviewSummary } from '@/features/dashboard/api'
import { usePermission } from '@/hooks/usePermission'
import { cn } from '@/lib/utils'
import { agendaDayLabel, agendaTimeLabel } from './overviewModel'
import { OverviewCard } from './OverviewParts'

type AgendaRow = OverviewSummary['agenda'][number]

function AgendaItem({ item, today }: { item: AgendaRow; today: string }) {
  const [, m, d] = item.dateIso.split('-')
  const isToday = item.dateIso === today
  return (
    <li className="flex gap-3 py-2">
      <div
        className={cn(
          'flex w-11 shrink-0 flex-col items-center rounded-lg border py-1 leading-none',
          isToday ? 'border-button/50 bg-button/8' : 'border-border/80'
        )}
      >
        <span className="text-base font-semibold tabular-nums text-foreground">{d}</span>
        <span className="mt-0.5 text-[10px] text-muted-foreground">
          {agendaDayLabel(item.dateIso, today) === 'Hôm nay' ? 'Nay' : `T${Number(m)}`}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <span className="truncate" title={item.topic}>
            {item.topic}
          </span>
          {item.isExam ? (
            <span className="shrink-0 rounded bg-warning-muted px-1.5 py-px text-[11px] font-medium text-warning dark:bg-warning/15">
              Thi
            </span>
          ) : null}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={item.className}>
          {agendaDayLabel(item.dateIso, today)} · {agendaTimeLabel(item.startTime, item.endTime)} ·{' '}
          {item.className}
        </p>
      </div>
    </li>
  )
}

/** Buổi học và lịch thi 14 ngày trước / sau hôm nay. */
export function ClassAgendaCard({ agenda, today }: { agenda: AgendaRow[]; today: string }) {
  const { canId } = usePermission()
  const canOpen = canId('manager.classes') || canId('hr.classes.view')
  const upcoming = agenda.filter((a) => a.dateIso >= today)
  const recent = agenda
    .filter((a) => a.dateIso < today)
    .reverse()
    .slice(0, 5)
  return (
    <OverviewCard title="Lịch học & thi" meta="14 ngày trước và sau hôm nay">
      <p className="text-xs font-medium text-muted-foreground">Sắp tới</p>
      {upcoming.length === 0 ? (
        <p className="mt-2 rounded-lg bg-muted/50 px-3 py-3 text-sm text-muted-foreground">
          Chưa có buổi học hay lịch thi nào trong 14 ngày tới.
          {canOpen ? (
            <>
              {' '}
              <Link
                to="/manager/classes"
                className="font-medium text-button underline-offset-4 hover:underline"
              >
                Xếp lịch
              </Link>
            </>
          ) : null}
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {upcoming.map((a) => (
            <AgendaItem key={a.id} item={a} today={today} />
          ))}
        </ul>
      )}
      {recent.length > 0 ? (
        <>
          <p className="mt-4 text-xs font-medium text-muted-foreground">Đã diễn ra</p>
          <ul className="divide-y divide-border/60">
            {recent.map((a) => (
              <AgendaItem key={a.id} item={a} today={today} />
            ))}
          </ul>
        </>
      ) : null}
    </OverviewCard>
  )
}
