import { useMemo } from 'react'
import { Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'
import { splitQuestionHint } from '../questionHint'
import { formatPoints } from '../scoring'

/**
 * Hiển thị nội dung câu hỏi, tách phần "Gợi ý:" (nếu có) ra một khối riêng.
 * `stem` vẫn là một chuỗi duy nhất như trong DB.
 */
export function QuestionStem({
  stem,
  index,
  points,
  className,
}: {
  stem: string
  /** Số thứ tự 0-based; truyền vào để hiện tiền tố "Câu N:". */
  index?: number
  /** Điểm tối đa của câu (đề chấm theo điểm) — hiện "(N điểm)" sau số câu. */
  points?: number
  className?: string
}) {
  const { question, hint } = useMemo(() => splitQuestionHint(stem), [stem])

  return (
    <div className={cn('space-y-3', className)}>
      <p className="whitespace-pre-line text-sm font-semibold leading-relaxed text-foreground">
        {index != null && (
          <span className="text-primary">
            Câu {index + 1}
            {points != null && (
              <span className="font-medium text-muted-foreground">
                {' '}
                ({formatPoints(points)} điểm)
              </span>
            )}
            :{' '}
          </span>
        )}
        {question}
      </p>
      {hint && (
        <div className="rounded-lg bg-muted/60 px-4 py-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Lightbulb className="size-3.5 text-amber-500" aria-hidden="true" />
            Gợi ý
          </p>
          {hint.intro.map((line, i) => (
            <p key={i} className="mt-1.5 text-sm leading-relaxed text-foreground/75">
              {line}
            </p>
          ))}
          {hint.items.length > 0 && (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-foreground/75 marker:text-muted-foreground/60">
              {hint.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
