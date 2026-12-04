import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { displayPersonName, gradingProgress, splitVisible } from '@/features/manager/gradingDisplay'
import { cn } from '@/lib/utils'
import { Building2, School } from 'lucide-react'
import type { ReactNode } from 'react'

const BRAND = '#006C49'

/** "+N" có tooltip liệt kê phần bị ẩn. */
function MoreChip({ items, label }: { items: string[]; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center rounded-full border border-dashed border-border px-2 py-0.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-[#006C49]/50 hover:text-[#006C49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006C49]/30"
          aria-label={`${label}: ${items.join(', ')}`}
        >
          +{items.length}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start" className="max-w-xs">
        <p className="mb-1 text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="text-xs leading-relaxed">{items.join(', ')}</p>
      </TooltipContent>
    </Tooltip>
  )
}

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-xs font-medium',
        className
      )}
    >
      {children}
    </span>
  )
}

/** Dòng phụ dưới tên kỳ thi: lớp học, hoặc vài phòng ban + số team (rê chuột để xem hết). */
export function GradingScopeSummary({
  isTeamExam,
  className,
  departments,
  teamNames,
}: {
  isTeamExam: boolean
  className: string
  departments: string[]
  teamNames: string[]
}) {
  if (!isTeamExam) {
    return (
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <School className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="truncate">{className}</span>
      </p>
    )
  }
  const { shown, rest } = splitVisible(departments, 3)
  return (
    <div className="mt-1.5 space-y-1.5">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          <span className="font-semibold text-foreground/80">{departments.length}</span> phòng ban ·{' '}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="underline decoration-dotted underline-offset-2 hover:text-[#006C49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006C49]/30"
              >
                <span className="font-semibold text-foreground/80">{teamNames.length}</span> team
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start" className="max-w-sm">
              <p className="mb-1 text-xs font-semibold text-muted-foreground">Team áp dụng</p>
              <p className="text-xs leading-relaxed">{teamNames.join(', ') || '—'}</p>
            </TooltipContent>
          </Tooltip>
        </span>
      </p>
      {departments.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {shown.map((d) => (
            <Chip key={d} className="bg-[#006C49]/8 text-[#006C49]">
              {d}
            </Chip>
          ))}
          {rest.length > 0 ? <MoreChip items={rest} label="Phòng ban khác" /> : null}
        </div>
      ) : null}
    </div>
  )
}

function initialOf(name: string): string {
  const words = name.split(' ').filter(Boolean)
  return (words[words.length - 1]?.charAt(0) ?? '?').toLocaleUpperCase('vi')
}

/** Người chấm: vài người đầu dạng chip (tên chuẩn hoá chữ hoa), phần còn lại "+N". */
export function GraderChips({ names, max = 2 }: { names: string[]; max?: number }) {
  const people = names.map(displayPersonName).filter(Boolean)
  if (people.length === 0) return <span className="text-sm text-muted-foreground">—</span>
  const { shown, rest } = splitVisible(people, max)
  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((n) => (
        <span
          key={n}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted/70 py-0.5 pl-0.5 pr-2 text-xs font-medium text-foreground"
        >
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
            style={{ backgroundColor: BRAND }}
            aria-hidden
          >
            {initialOf(n)}
          </span>
          <span className="truncate">{n}</span>
        </span>
      ))}
      {rest.length > 0 ? <MoreChip items={rest} label="Người chấm khác" /> : null}
    </div>
  )
}

/** Tiến độ chấm: "7/28 đã chấm" + nhãn trạng thái + thanh tiến độ. */
export function GradingProgressCell({
  total,
  pending,
  drafts,
}: {
  total: number
  pending: number
  drafts: number
}) {
  if (total === 0) return <span className="text-sm text-muted-foreground">Chưa có bài nộp</span>
  const { graded, percent } = gradingProgress({ total, pending, drafts })
  const badge =
    pending > 0
      ? { text: `${pending} chờ chấm`, dot: 'bg-rose-500', cls: 'text-rose-700' }
      : drafts > 0
        ? { text: `${drafts} bản nháp`, dot: 'bg-amber-500', cls: 'text-amber-700' }
        : { text: 'Đã chấm hết', dot: 'bg-emerald-500', cls: 'text-emerald-700' }
  return (
    <div className="min-w-[170px] space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
        <span className="text-sm tabular-nums text-muted-foreground">
          <span className="font-bold text-foreground">{graded}</span>/{total} đã chấm
        </span>
        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{percent}%</span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Tiến độ chấm"
      >
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${percent}%`, backgroundColor: BRAND }}
        />
      </div>
      <p
        className={cn(
          'flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold',
          badge.cls
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full', badge.dot)} aria-hidden />
        {badge.text}
      </p>
    </div>
  )
}
