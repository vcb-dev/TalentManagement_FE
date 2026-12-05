import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DEFAULT_GRADING_CRITERIA,
  GRADING_CRITERIA_TOTAL_POINTS,
  MAX_GRADING_CRITERIA,
  newCriterionId,
  parseMaxPoints,
  sumDraftMaxPoints,
  toCriteriaDrafts,
  type GradingCriterionDraft,
} from '@/features/exam-papers/gradingCriteria'
import { formatPoints } from '@/features/exam-papers/scoring'
import { cn } from '@/lib/utils'

const SEGMENT_TONES = ['bg-button', 'bg-button/70', 'bg-button/45', 'bg-button/25']

/**
 * Tiêu chí chấm của lịch thi: thêm / sửa tên / sửa điểm tối đa / xoá từng tiêu chí; thanh tổng
 * phải đúng 10 điểm (điểm tối đa một câu tự luận). Rỗng = người chấm nhập thẳng điểm câu 0–10.
 */
export function GradingCriteriaField({
  value,
  onChange,
  idPrefix,
}: {
  value: GradingCriterionDraft[]
  onChange: (next: GradingCriterionDraft[]) => void
  idPrefix: string
}) {
  const total = sumDraftMaxPoints(value)
  const ok = Math.abs(total - GRADING_CRITERIA_TOTAL_POINTS) < 1e-9
  const canAdd = value.length < MAX_GRADING_CRITERIA

  const update = (index: number, patch: Partial<GradingCriterionDraft>) =>
    onChange(value.map((c, i) => (i === index ? { ...c, ...patch } : c)))
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index))
  const add = () => {
    const remaining = GRADING_CRITERIA_TOTAL_POINTS - total
    onChange([
      ...value,
      {
        id: newCriterionId(value),
        label: '',
        maxPoints: remaining > 0 ? formatPoints(remaining) : '',
      },
    ])
  }

  if (value.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Chưa có tiêu chí — người chấm nhập thẳng điểm từng câu tự luận (0–
          {GRADING_CRITERIA_TOTAL_POINTS}).
        </p>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(toCriteriaDrafts(DEFAULT_GRADING_CRITERIA))}
          >
            Dùng 3 tiêu chí mẫu
          </Button>
          <Button type="button" size="sm" className="gap-1.5" onClick={add}>
            <Plus className="h-4 w-4" aria-hidden />
            Thêm tiêu chí
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {value.map((c, i) => {
          const labelId = `${idPrefix}-${c.id}-label`
          const maxId = `${idPrefix}-${c.id}-max`
          const max = parseMaxPoints(c.maxPoints)
          const maxInvalid = c.maxPoints.trim() !== '' && (max == null || max <= 0)
          return (
            <li
              key={c.id}
              className="flex items-center gap-2 rounded-xl border border-border/80 bg-card py-2 pl-3 pr-2"
            >
              <span
                className={cn(
                  'size-2 shrink-0 rounded-full',
                  SEGMENT_TONES[i % SEGMENT_TONES.length]
                )}
                aria-hidden
              />
              <label htmlFor={labelId} className="sr-only">
                Tên tiêu chí {i + 1}
              </label>
              <Input
                id={labelId}
                value={c.label}
                onChange={(e) => update(i, { label: e.target.value })}
                placeholder={`Tên tiêu chí ${i + 1}`}
                maxLength={120}
                className="h-9 min-w-0 flex-1 text-sm font-semibold"
              />
              <label htmlFor={maxId} className="sr-only">
                Điểm tối đa của tiêu chí {i + 1}
              </label>
              <div className="relative w-24 shrink-0">
                <Input
                  id={maxId}
                  inputMode="decimal"
                  value={c.maxPoints}
                  onChange={(e) => update(i, { maxPoints: e.target.value })}
                  placeholder="0"
                  aria-invalid={maxInvalid || undefined}
                  className={cn(
                    'h-9 pr-11 text-right text-sm font-semibold tabular-nums',
                    maxInvalid && 'border-danger'
                  )}
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  điểm
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-danger"
                onClick={() => remove(i)}
                aria-label={`Xoá tiêu chí ${c.label.trim() || i + 1}`}
                title="Xoá tiêu chí"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={add}
          disabled={!canAdd}
          title={canAdd ? undefined : `Tối đa ${MAX_GRADING_CRITERIA} tiêu chí`}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Thêm tiêu chí
        </Button>
        <div className="flex min-w-40 flex-1 items-center gap-3">
          <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
            {value.map((c, i) => (
              <div
                key={c.id}
                className={cn(
                  'h-full transition-[width] duration-300 ease-out',
                  SEGMENT_TONES[i % SEGMENT_TONES.length]
                )}
                style={{
                  width: `${Math.min(100, (Math.max(0, parseMaxPoints(c.maxPoints) ?? 0) / GRADING_CRITERIA_TOTAL_POINTS) * 100)}%`,
                }}
              />
            ))}
          </div>
          <span
            className={cn(
              'shrink-0 text-xs font-semibold tabular-nums',
              ok ? 'text-success' : 'text-danger'
            )}
            aria-live="polite"
          >
            Tổng {formatPoints(total)}/{GRADING_CRITERIA_TOTAL_POINTS} điểm
            {ok ? '' : ` · cần đúng ${GRADING_CRITERIA_TOTAL_POINTS}`}
          </span>
        </div>
      </div>
    </div>
  )
}
