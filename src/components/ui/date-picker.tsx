import * as React from 'react'
import { CalendarIcon, X } from 'lucide-react'
import { endOfMonth, format, isValid, parseISO, startOfMonth } from 'date-fns'
import { vi } from 'date-fns/locale'
import { Button } from '@/components/ui/button'
import { DatePickerPanel } from '@/components/ui/date-picker-panel'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type LockToMonth = {
  /** Năm (4 chữ số) */
  year: number
  /** Tháng 1..12 */
  month: number
}

type DatePickerProps = {
  value?: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  className?: string
  /** Không truyền `min` / `max` = chọn được ngày của bất kỳ năm nào, kể cả tương lai. */
  min?: string
  max?: string
  /**
   * Khoá lịch chỉ cho chọn ngày trong đúng tháng/năm này — ẩn mọi nút đổi tháng / năm.
   */
  lockToMonth?: LockToMonth
  /** Nhãn hiển thị trên nút (vd. "Hôm nay, 19/05/2026") thay cho dd/MM/yyyy */
  displayLabel?: string
  /** Toolbar: ô cố định ~5.5rem, không w-full. */
  size?: 'default' | 'toolbar'
  /** Hiện nút × để xoá ngày đã chọn (gọi `onChange('')`). */
  clearable?: boolean
  /** Nhãn cho trình đọc màn hình của nút xoá. */
  clearLabel?: string
}

function parseDateString(value?: string): Date | undefined {
  if (!value) return undefined
  const parsed = parseISO(value)
  if (!isValid(parsed)) return undefined
  return parsed
}

export function DatePicker({
  value,
  onChange,
  disabled,
  placeholder = 'Chọn ngày',
  className,
  min,
  max,
  lockToMonth,
  displayLabel,
  size = 'default',
  clearable = false,
  clearLabel = 'Xoá ngày',
}: DatePickerProps) {
  const isToolbar = size === 'toolbar'
  const [open, setOpen] = React.useState(false)
  const selectedDate = parseDateString(value)
  const showClear = clearable && Boolean(value) && !disabled

  const lockedFirstDay = React.useMemo(
    () =>
      lockToMonth ? startOfMonth(new Date(lockToMonth.year, lockToMonth.month - 1, 1)) : undefined,
    [lockToMonth]
  )
  const lockedLastDay = React.useMemo(
    () =>
      lockToMonth ? endOfMonth(new Date(lockToMonth.year, lockToMonth.month - 1, 1)) : undefined,
    [lockToMonth]
  )

  const minDate = lockedFirstDay ?? parseDateString(min)
  const maxDate = lockedLastDay ?? parseDateString(max)

  const commit = (next: string) => {
    onChange(next)
    setOpen(false)
  }

  const picker = (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            'w-full justify-start border-border bg-card text-left font-medium text-foreground shadow-none hover:border-button/50 hover:bg-card data-[state=open]:border-button data-[state=open]:ring-2 data-[state=open]:ring-button/20',
            isToolbar
              ? 'h-9 min-w-0 rounded-lg px-2.5 py-0 text-xs active:scale-100'
              : 'h-12 rounded-2xl px-4 py-3 text-sm',
            !selectedDate && 'font-normal text-muted-foreground',
            className,
            showClear && (isToolbar ? 'pr-7' : 'pr-11')
          )}
        >
          <CalendarIcon
            className={cn(
              'shrink-0 text-muted-foreground',
              isToolbar ? 'mr-1 h-3 w-3' : 'mr-2 h-4 w-4'
            )}
            aria-hidden
          />
          {displayLabel ??
            (selectedDate ? format(selectedDate, 'dd/MM/yyyy', { locale: vi }) : placeholder)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto overflow-hidden rounded-xl p-0"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DatePickerPanel
          selected={selectedDate}
          minDate={minDate}
          maxDate={maxDate}
          locked={Boolean(lockToMonth)}
          onSelect={(date) => commit(format(date, 'yyyy-MM-dd'))}
          onClear={showClear ? () => commit('') : undefined}
        />
      </PopoverContent>
    </Popover>
  )

  if (!showClear) return picker

  // Nút xoá nằm cạnh (không lồng trong) nút mở lịch — button lồng button là HTML sai.
  return (
    <div className="relative">
      {picker}
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label={clearLabel}
        title={clearLabel}
        className={cn(
          'absolute top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40',
          isToolbar ? 'right-1.5 size-5' : 'right-2.5 size-7'
        )}
      >
        <X className={isToolbar ? 'size-3' : 'size-4'} aria-hidden />
      </button>
    </div>
  )
}
