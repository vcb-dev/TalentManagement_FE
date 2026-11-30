import { useRef, useState } from 'react'
import { AlertTriangle, CalendarClock, Clock } from 'lucide-react'
import { DatePicker } from '@/components/ui/date-picker'
import {
  addDaysToDateIso,
  formatDateIsoVi,
  formatWindowLength,
  vnEpochMs,
  weekdayVi,
} from '@/features/teacher/submissionDeadline'
import { digitsOnlyMax2, joinTimeHm, splitTimeToParts } from '@/lib/time24h'
import { cn } from '@/lib/utils'

export type SubmissionWindowDraft = {
  openDate: string
  openTime: string
  closeDate: string
  closeTime: string
}

/**
 * `submission`: khung nộp bài phản tư (mở nhận bài → hạn chót).
 * `exam`: khung vào thi — học viên được BẮT ĐẦU làm bài trong khoảng này, mỗi lượt có số phút riêng.
 */
export type SubmissionWindowVariant = 'submission' | 'exam'

const WINDOW_COPY: Record<
  SubmissionWindowVariant,
  {
    open: string
    close: string
    openTime: string
    closeTime: string
    presets: string
    summary: string
    closedAlready: string
    missingOpen: string
    missingClose: string
    closeBeforeOpen: string
  }
> = {
  submission: {
    open: 'Mở nhận bài',
    close: 'Hạn chót nộp bài',
    openTime: 'Giờ mở nhận bài',
    closeTime: 'Giờ hạn chót',
    presets: 'Hạn chót nhanh (23:59):',
    summary: 'Học viên nộp bài từ',
    closedAlready: 'Hạn chót này đã qua — học viên chưa nộp sẽ không nộp được nữa.',
    missingOpen: 'Chọn ngày mở nhận bài.',
    missingClose: 'Chọn ngày của hạn chót.',
    closeBeforeOpen: 'Hạn chót phải sau thời điểm mở nhận bài.',
  },
  exam: {
    open: 'Mở vào thi',
    close: 'Đóng vào thi',
    openTime: 'Giờ mở vào thi',
    closeTime: 'Giờ đóng vào thi',
    presets: 'Đóng nhanh (23:59):',
    summary: 'Học viên được bắt đầu làm bài từ',
    closedAlready: 'Thời điểm đóng này đã qua — học viên chưa vào thi sẽ không vào được nữa.',
    missingOpen: 'Chọn ngày mở vào thi.',
    missingClose: 'Chọn ngày đóng vào thi.',
    closeBeforeOpen: 'Thời điểm đóng vào thi phải sau thời điểm mở.',
  },
}

export function submissionWindowDraftError(
  d: SubmissionWindowDraft,
  variant: SubmissionWindowVariant = 'submission'
): string | null {
  const copy = WINDOW_COPY[variant]
  if (!d.openDate) return copy.missingOpen
  if (!d.closeDate) return copy.missingClose
  if (vnEpochMs(d.closeDate, d.closeTime) <= vnEpochMs(d.openDate, d.openTime)) {
    return copy.closeBeforeOpen
  }
  return null
}

export function formatWindowPoint(dateIso: string, timeHm: string): string {
  return `${timeHm}, ${weekdayVi(dateIso)} ${formatDateIsoVi(dateIso)}`
}

const DEADLINE_PRESETS = [
  { days: 0, label: 'Cuối ngày mở' },
  { days: 1, label: '+1 ngày' },
  { days: 3, label: '+3 ngày' },
  { days: 7, label: '+1 tuần' },
] as const
const END_OF_DAY = '23:59'

function TimeHmInput({
  value,
  onChange,
  label,
  className,
}: {
  value: string
  onChange: (next: string) => void
  label: string
  className?: string
}) {
  const [hh, mm] = splitTimeToParts(value)
  const draftRef = useRef<{ part: 'h' | 'm'; text: string } | null>(null)
  const [draft, setDraftState] = useState<{ part: 'h' | 'm'; text: string } | null>(null)
  const setDraft = (next: { part: 'h' | 'm'; text: string } | null) => {
    draftRef.current = next
    setDraftState(next)
  }
  const minuteRef = useRef<HTMLInputElement>(null)

  const commit = (part: 'h' | 'm', text: string) =>
    onChange(part === 'h' ? joinTimeHm(text, mm) : joinTimeHm(hh, text))

  const partInput = (part: 'h' | 'm') => (
    <input
      ref={part === 'm' ? minuteRef : undefined}
      inputMode="numeric"
      maxLength={2}
      aria-label={`${label} — ${part === 'h' ? 'giờ' : 'phút'}`}
      value={draft?.part === part ? draft.text : part === 'h' ? hh : mm}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const text = digitsOnlyMax2(e.target.value)
        if (text.length === 2) {
          setDraft(null)
          commit(part, text)
          if (part === 'h') minuteRef.current?.focus()
        } else {
          setDraft({ part, text })
        }
      }}
      onBlur={() => {
        const d = draftRef.current
        if (d?.part === part) {
          setDraft(null)
          commit(part, d.text)
        }
      }}
      className="w-6 bg-transparent p-0 text-center text-sm font-semibold tabular-nums text-foreground outline-none"
    />
  )

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'flex h-10 w-[6.5rem] shrink-0 items-center gap-0.5 rounded-xl border border-border bg-background px-3 shadow-sm focus-within:ring-2 focus-within:ring-button/35',
        className
      )}
    >
      <Clock className="mr-1.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      {partInput('h')}
      <span className="font-semibold text-muted-foreground">:</span>
      {partInput('m')}
    </div>
  )
}

export function SubmissionWindowFields({
  value,
  onChange,
  labelClassName,
  controlClassName,
  idPrefix,
  variant = 'submission',
}: {
  value: SubmissionWindowDraft
  onChange: (next: SubmissionWindowDraft) => void
  labelClassName?: string
  controlClassName?: string
  idPrefix: string
  variant?: SubmissionWindowVariant
}) {
  const copy = WINDOW_COPY[variant]
  const set = (patch: Partial<SubmissionWindowDraft>) => onChange({ ...value, ...patch })
  const error = submissionWindowDraftError(value, variant)
  const openMs = value.openDate ? vnEpochMs(value.openDate, value.openTime) : NaN
  const closeMs = value.closeDate ? vnEpochMs(value.closeDate, value.closeTime) : NaN
  const closedAlready = !error && closeMs <= Date.now()
  const label = cn('block text-xs font-semibold text-muted-foreground', labelClassName)
  const dateClass = cn('h-10 min-w-0 flex-1 rounded-xl', controlClassName)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <fieldset className="min-w-0 space-y-1.5">
          <legend id={`${idPrefix}-open`} className={label}>
            {copy.open}
          </legend>
          <div className="flex gap-2">
            <DatePicker
              value={value.openDate}
              onChange={(openDate) => {
                if (openDate && value.openDate && value.closeDate) {
                  const gapDays = Math.round(
                    (vnEpochMs(value.closeDate, '00:00') - vnEpochMs(value.openDate, '00:00')) /
                      86_400_000
                  )
                  if (openDate > value.closeDate) {
                    set({ openDate, closeDate: addDaysToDateIso(openDate, Math.max(0, gapDays)) })
                    return
                  }
                }
                set({ openDate })
              }}
              className={dateClass}
            />
            <TimeHmInput
              label={copy.openTime}
              value={value.openTime}
              onChange={(openTime) => set({ openTime })}
              className={controlClassName}
            />
          </div>
        </fieldset>
        <fieldset className="min-w-0 space-y-1.5">
          <legend id={`${idPrefix}-close`} className={label}>
            {copy.close}
          </legend>
          <div className="flex gap-2">
            <DatePicker
              value={value.closeDate}
              onChange={(closeDate) => set({ closeDate })}
              min={value.openDate || undefined}
              className={dateClass}
            />
            <TimeHmInput
              label={copy.closeTime}
              value={value.closeTime}
              onChange={(closeTime) => set({ closeTime })}
              className={controlClassName}
            />
          </div>
        </fieldset>
      </div>

      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label={variant === 'exam' ? 'Chọn nhanh giờ đóng vào thi' : 'Chọn nhanh hạn chót'}
      >
        <span className="mr-1 text-xs text-muted-foreground">{copy.presets}</span>
        {DEADLINE_PRESETS.map((p) => {
          const target = value.openDate ? addDaysToDateIso(value.openDate, p.days) : ''
          const selected = !!target && value.closeDate === target && value.closeTime === END_OF_DAY
          return (
            <button
              key={p.days}
              type="button"
              disabled={!value.openDate}
              aria-pressed={selected}
              onClick={() => set({ closeDate: target, closeTime: END_OF_DAY })}
              className={cn(
                'h-7 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/35 disabled:pointer-events-none disabled:opacity-40',
                selected
                  ? 'border-button bg-button text-white'
                  : 'border-border bg-card text-muted-foreground hover:border-button/40 hover:text-foreground'
              )}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        <div className="flex items-start gap-2 rounded-xl border border-button/20 bg-button/5 px-3 py-2.5 text-sm text-foreground">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-button" aria-hidden />
          <p className="min-w-0">
            {copy.summary}{' '}
            <span className="font-semibold tabular-nums">
              {formatWindowPoint(value.openDate, value.openTime)}
            </span>{' '}
            đến{' '}
            <span className="font-semibold tabular-nums">
              {formatWindowPoint(value.closeDate, value.closeTime)}
            </span>
            <span className="text-muted-foreground">
              {' '}
              · mở trong {formatWindowLength(closeMs - openMs)}
            </span>
            {closedAlready ? (
              <span className="mt-1 block text-xs font-semibold text-warning">
                {copy.closedAlready}
              </span>
            ) : null}
          </p>
        </div>
      )}
    </div>
  )
}
