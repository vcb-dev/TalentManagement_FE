import * as React from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, addYears, endOfMonth, format, startOfDay, startOfMonth } from 'date-fns'
import { vi } from 'date-fns/locale'
import { DayPicker } from 'react-day-picker'
import { cn } from '@/lib/utils'

type View = 'day' | 'month' | 'year'

const YEARS_PER_PAGE = 12

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40 disabled:pointer-events-none disabled:opacity-35'
const navButton = cn(
  'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
  focusRing
)
const gridCell = cn('h-11 rounded-lg text-sm font-medium tabular-nums transition-colors', focusRing)

function gridCellState(selected: boolean, isCurrent: boolean) {
  if (selected) return 'bg-button text-white hover:bg-button/90'
  return cn(
    'text-foreground hover:bg-button/10 hover:text-button',
    isCurrent && 'font-semibold text-button ring-1 ring-inset ring-button/40'
  )
}

type DatePickerPanelProps = {
  selected?: Date
  /** Tháng mở sẵn khi chưa chọn ngày nào (mặc định: tháng này). */
  initialMonth?: Date
  /** Không truyền = không giới hạn: đi tới năm nào cũng được. */
  minDate?: Date
  maxDate?: Date
  /** Chỉ cho chọn trong tháng của `minDate` — ẩn đổi tháng / năm. */
  locked?: boolean
  onSelect: (date: Date) => void
  /** Có truyền thì hiện nút "Xoá ngày" ở chân lịch. */
  onClear?: () => void
  /** Ẩn hàng nút "Hôm nay / Xoá ngày" khi nơi dùng đã có chân riêng. */
  hideFooter?: boolean
  className?: string
}

/**
 * Lịch chọn ngày: bấm tiêu đề để nhảy thẳng tới tháng / năm bất kỳ (ngày → tháng → năm), mũi tên để
 * đi từng bước. Mount lại mỗi lần mở popover nên luôn bắt đầu từ ngày đang chọn.
 */
export function DatePickerPanel({
  selected,
  initialMonth,
  minDate,
  maxDate,
  locked = false,
  onSelect,
  onClear,
  hideFooter = false,
  className,
}: DatePickerPanelProps) {
  const today = startOfDay(new Date())
  const [view, setView] = React.useState<View>('day')
  const [month, setMonth] = React.useState(() => {
    const anchor = selected ?? initialMonth
    if (anchor) return startOfMonth(anchor)
    if (minDate && today < minDate) return startOfMonth(minDate)
    if (maxDate && today > maxDate) return startOfMonth(maxDate)
    return startOfMonth(today)
  })

  const year = month.getFullYear()
  const firstYear = year - (year % YEARS_PER_PAGE)
  const outOfRange = (from: Date, to: Date) =>
    Boolean((minDate && to < startOfDay(minDate)) || (maxDate && from > startOfDay(maxDate)))
  const isDayDisabled = (date: Date) => outOfRange(startOfDay(date), startOfDay(date))

  const step = {
    day: { by: (n: number) => addMonths(month, n), prev: 'Tháng trước', next: 'Tháng sau' },
    month: { by: (n: number) => addYears(month, n), prev: 'Năm trước', next: 'Năm sau' },
    year: {
      by: (n: number) => addYears(month, n * YEARS_PER_PAGE),
      prev: '12 năm trước',
      next: '12 năm sau',
    },
  }[view]

  /** Khoảng thời gian mà trang lịch chứa `anchor` đang phủ — để khoá mũi tên khi ra ngoài min/max. */
  const pageRange = (anchor: Date): [Date, Date] => {
    if (view === 'day') return [anchor, endOfMonth(anchor)]
    const y = anchor.getFullYear()
    const from = view === 'month' ? y : y - (y % YEARS_PER_PAGE)
    const to = view === 'month' ? y : from + YEARS_PER_PAGE - 1
    return [new Date(from, 0, 1), new Date(to, 11, 31)]
  }

  const title =
    view === 'day'
      ? `Tháng ${month.getMonth() + 1}, ${year}`
      : view === 'month'
        ? `Năm ${year}`
        : `${firstYear} – ${firstYear + YEARS_PER_PAGE - 1}`

  return (
    <div className={cn('w-[19rem] max-w-[calc(100vw-2rem)]', className)}>
      <div className="flex items-center justify-between gap-1 px-3 pt-3">
        {locked ? (
          <p className="w-full py-1 text-center text-sm font-semibold text-foreground">{title}</p>
        ) : (
          <>
            <button
              type="button"
              className={navButton}
              aria-label={step.prev}
              disabled={outOfRange(...pageRange(step.by(-1)))}
              onClick={() => setMonth(step.by(-1))}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              className={cn(
                'inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-foreground transition-colors enabled:hover:bg-muted',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40'
              )}
              disabled={view === 'year'}
              aria-live="polite"
              title={view === 'day' ? 'Chọn tháng' : view === 'month' ? 'Chọn năm' : undefined}
              onClick={() => setView(view === 'day' ? 'month' : 'year')}
            >
              {title}
              {view === 'year' ? null : (
                <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
              )}
            </button>
            <button
              type="button"
              className={navButton}
              aria-label={step.next}
              disabled={outOfRange(...pageRange(step.by(1)))}
              onClick={() => setMonth(step.by(1))}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </>
        )}
      </div>

      {view === 'day' ? (
        <DayPicker
          mode="single"
          required
          locale={vi}
          month={month}
          onMonthChange={(next) => {
            if (!locked) setMonth(next)
          }}
          selected={selected}
          onSelect={onSelect}
          disabled={isDayDisabled}
          showOutsideDays={!locked}
          fixedWeeks={!locked}
          hideNavigation
          formatters={{
            formatWeekdayName: (date) => (date.getDay() === 0 ? 'CN' : `T${date.getDay() + 1}`),
          }}
          labels={{
            labelGrid: () => title,
            labelDayButton: (date, modifiers) =>
              [
                format(date, 'dd/MM/yyyy'),
                modifiers.today && 'hôm nay',
                modifiers.selected && 'đang chọn',
              ]
                .filter(Boolean)
                .join(', '),
          }}
          className="px-3 pb-2 pt-1.5"
          classNames={{
            month_caption: 'hidden',
            month_grid: 'w-full table-fixed border-collapse',
            weekday: 'h-8 text-center text-xs font-medium text-muted-foreground',
            day: 'p-0 text-center',
            day_button: cn(
              'mx-auto flex size-9 items-center justify-center rounded-lg text-sm tabular-nums text-foreground transition-colors hover:bg-button/10 hover:text-button',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40'
            ),
            outside: '[&>button]:text-muted-foreground/60',
            today:
              '[&>button]:font-semibold [&>button]:text-button [&>button]:ring-1 [&>button]:ring-inset [&>button]:ring-button/40',
            selected:
              '[&>button]:bg-button [&>button]:font-semibold [&>button]:text-white [&>button]:hover:bg-button/90 [&>button]:hover:text-white',
            disabled: '[&>button]:pointer-events-none [&>button]:opacity-35',
          }}
        />
      ) : null}

      {view === 'month' ? (
        <div className="grid grid-cols-3 gap-1.5 p-3">
          {Array.from({ length: 12 }, (_, i) => {
            const first = new Date(year, i, 1)
            const isSelected = selected?.getFullYear() === year && selected.getMonth() === i
            const isCurrent = today.getFullYear() === year && today.getMonth() === i
            return (
              <button
                key={i}
                type="button"
                aria-pressed={isSelected}
                disabled={outOfRange(first, endOfMonth(first))}
                className={cn(gridCell, gridCellState(isSelected, isCurrent))}
                onClick={() => {
                  setMonth(first)
                  setView('day')
                }}
              >
                Tháng {i + 1}
              </button>
            )
          })}
        </div>
      ) : null}

      {view === 'year' ? (
        <div className="grid grid-cols-3 gap-1.5 p-3">
          {Array.from({ length: YEARS_PER_PAGE }, (_, i) => firstYear + i).map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={selected?.getFullYear() === y}
              disabled={outOfRange(new Date(y, 0, 1), new Date(y, 11, 31))}
              className={cn(
                gridCell,
                gridCellState(selected?.getFullYear() === y, today.getFullYear() === y)
              )}
              onClick={() => {
                setMonth(new Date(y, month.getMonth(), 1))
                setView('month')
              }}
            >
              {y}
            </button>
          ))}
        </div>
      ) : null}

      {hideFooter ? null : (
        <div className="flex items-center justify-between gap-2 border-t border-border/70 px-3 py-2">
          <button
            type="button"
            className={cn(
              'h-8 rounded-lg px-2.5 text-xs font-semibold text-button transition-colors hover:bg-button/10',
              focusRing
            )}
            disabled={isDayDisabled(today)}
            title={format(today, 'dd/MM/yyyy')}
            onClick={() => onSelect(today)}
          >
            Hôm nay
          </button>
          {onClear ? (
            <button
              type="button"
              className={cn(
                'h-8 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive',
                focusRing
              )}
              onClick={onClear}
            >
              Xoá ngày
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
