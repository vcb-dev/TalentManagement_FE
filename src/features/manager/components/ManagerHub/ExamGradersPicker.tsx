import { EmployeeAvatar } from '@/components/shared/EmployeeAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTeacherOptions } from '@/features/manager/hooks'
import { Loader2, Search, Shuffle, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export type GraderOption = { userId: string; name: string; email: string }

const FIELD_LABEL = 'block text-xs font-semibold text-muted-foreground'

/** Số bài mỗi người khi chia đều `total` bài cho `graders` người, vd. 10 bài / 3 người → "3–4". */
export function evenShareLabel(total: number, graders: number): string {
  if (graders <= 0 || total <= 0) return '0'
  const low = Math.floor(total / graders)
  return total % graders === 0 ? String(low) : `${low}–${low + 1}`
}

/**
 * Chọn nhiều người chấm cho một lịch thi. Bài nộp được hệ thống chia đều ngẫu nhiên cho các
 * người này (mỗi bài lưu người được phân); đổi danh sách thì các bài chưa chấm được chia lại.
 */
export function ExamGradersPicker({
  value,
  onChange,
  submittedCount = 0,
  inputId = 'exam-graders',
}: {
  value: GraderOption[]
  onChange: (next: GraderOption[]) => void
  /** Số bài đã nộp của lịch (khi sửa) — để báo trước mỗi người khoảng bao nhiêu bài. */
  submittedCount?: number
  inputId?: string
}) {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 400)
    return () => clearTimeout(t)
  }, [query])
  const { data: options = [], isFetching } = useTeacherOptions(debounced)
  const selectedIds = new Set(value.map((g) => g.userId))
  const available = options.filter((o) => !selectedIds.has(o.userId))

  const add = (opt: GraderOption) => {
    onChange([...value, opt])
    setQuery('')
    setDebounced('')
  }
  const remove = (userId: string) => onChange(value.filter((g) => g.userId !== userId))

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className={FIELD_LABEL}>
          Người chấm thi
          {value.length > 0 ? (
            <span className="ml-1.5 font-normal text-muted-foreground">({value.length} người)</span>
          ) : null}
        </label>
      </div>

      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Người chấm đã chọn">
          {value.map((g) => (
            <li
              key={g.userId}
              className="flex max-w-full items-center gap-2 rounded-xl border border-button/30 bg-button/5 py-1 pl-1.5 pr-1"
            >
              <EmployeeAvatar
                name={g.name}
                className="size-6 shadow-none ring-0"
                fallbackClassName="bg-button/10 text-button text-[10px]"
              />
              <span
                className="min-w-0 truncate text-sm font-semibold text-foreground"
                title={g.email}
              >
                {g.name}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6 min-h-6 rounded-lg text-muted-foreground hover:text-destructive"
                aria-label={`Bỏ ${g.name} khỏi danh sách người chấm`}
                onClick={() => remove(g.userId)}
              >
                <X className="size-3.5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={inputId}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={value.length > 0 ? 'Thêm người chấm khác…' : 'Gõ tên hoặc email người chấm…'}
          autoComplete="off"
          className="h-10 rounded-xl pl-9"
        />
        {query.trim().length > 0 ? (
          <div className="absolute z-50 mt-1.5 max-h-56 w-full overflow-auto rounded-xl border border-border bg-card p-1.5 shadow-xl">
            {isFetching || debounced !== query ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin text-button" />
              </div>
            ) : available.length === 0 ? (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">
                {options.length > 0
                  ? 'Những người này đã được chọn.'
                  : 'Không tìm thấy nhân sự phù hợp.'}
              </p>
            ) : (
              available.map((opt) => (
                <button
                  key={opt.userId}
                  type="button"
                  className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-button/10 focus-visible:bg-button/10 focus-visible:outline-none"
                  onClick={() => add(opt)}
                >
                  <span className="text-sm font-semibold text-foreground">{opt.name}</span>
                  <span className="text-xs text-muted-foreground">{opt.email}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Shuffle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Bài nộp được chia đều ngẫu nhiên cho các người chấm; mỗi người chỉ thấy và chấm bài được
          phân cho mình.
          {submittedCount > 0 && value.length > 0
            ? ` Hiện có ${submittedCount} bài đã nộp → khoảng ${evenShareLabel(submittedCount, value.length)} bài/người (bài đã chấm giữ nguyên người chấm).`
            : ''}
        </span>
      </p>
    </div>
  )
}
