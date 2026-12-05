import { useMemo, useState, type ReactNode } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Eye,
  MessageSquare,
  Search,
  Users,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Breadcrumb } from '@/components/shared/Breadcrumb'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { EmptyState } from '@/components/shared/EmptyState'
import { SkeletonSubmissionCardList } from '@/components/ui/skeleton'
import {
  useGradeSubmission,
  useManagerSubmissions,
  useSubmissionFeedback,
} from '@/features/exam/hooks'
import {
  DEFAULT_ESSAY_CRITERIA_WEIGHTS,
  ESSAY_CRITERIA,
  type EssayCriteriaWeights,
} from '@/features/exam-papers/criteria'
import {
  formatPoints,
  formatTotalScore,
  MAX_QUESTION_POINTS,
  paperMaxPoints,
  parseQuestionScore,
  pointsToStoredScore,
  sumPoints,
} from '@/features/exam-papers/scoring'
import { splitQuestionHint } from '@/features/exam-papers/questionHint'
import {
  criteriaQuestionScore,
  criteriaScoreItems,
  parsedCriteriaInputs,
  readGradingCriteria,
  storedCriteriaScores,
  type GradingCriterion,
} from '@/features/exam-papers/gradingCriteria'
import type { z } from 'zod'
import type { examSubmissionApiSchema, GraderScore } from '@/features/exam/schemas'
import { ExportAssignedGradingButton } from '@/features/exam/components/ExportAssignedGradingButton'
import { graderDisplay } from '@/features/exam/graderLabel'
import { displayPersonName } from '@/features/manager/gradingDisplay'
import { useAuthStore } from '@/stores/auth.store'

type Submission = z.infer<typeof examSubmissionApiSchema>
type QuestionGrade = { score: number; auto?: boolean; criteria: string[] }
/** Định dạng điểm một câu tự luận theo thang của đề: "7,5/10" hoặc "80%". */
type FormatQuestionScore = (score: number) => string
type SaveStatus = 'grading' | 'done'
type GradingCardProps = {
  submission: Submission
  /** Gọi sau khi lưu thành công — màn chấm dùng để chuyển sang bài kế tiếp. */
  onSaved?: (status: SaveStatus) => void
}

/** Điểm câu tự luận = tổng % các tiêu chí đạt (0–100). */
function essayScoreFromCriteria(weights: EssayCriteriaWeights, selectedCriteria: string[]): number {
  return ESSAY_CRITERIA.reduce(
    (sum, c) => sum + (selectedCriteria.includes(c.id) ? weights[c.id] || 0 : 0),
    0
  )
}

function questionAnswerText(answers: unknown, questionId: string): string {
  if (!answers || typeof answers !== 'object') return ''
  const v = (answers as Record<string, unknown>)[questionId]
  return typeof v === 'string' ? v : ''
}

/* ------------------------------------------------------------------ */
/* Khối dùng chung                                                     */
/* ------------------------------------------------------------------ */

function StatusBadge({ submission, label }: { submission: Submission; label?: string }) {
  if (submission.status === 'done') {
    return (
      <Badge variant="success" className="gap-1 text-xs">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Đã chấm{label ? ` · ${label}` : ''}
      </Badge>
    )
  }
  if (submission.status === 'grading') {
    return (
      <Badge variant="warning" className="text-xs">
        Đang chấm (nháp)
      </Badge>
    )
  }
  return (
    <Badge variant="muted" className="text-xs">
      Chờ chấm
    </Badge>
  )
}

function FeedbackPanel({ submissionId }: { submissionId: string }) {
  const { data: feedback } = useSubmissionFeedback(submissionId)
  if (!feedback) return null
  return (
    <div className="flex items-start gap-2 rounded-xl border border-button/20 bg-button/5 p-4 text-sm">
      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-button" />
      <div>
        <p className="text-xs font-semibold text-button">Feedback từ học viên</p>
        <p className="mt-1 text-foreground">{feedback.content}</p>
      </div>
    </div>
  )
}

/** "Người chấm: …" — lịch cũ: người lưu điểm; lịch nhiều người chấm: ai đã chấm / tiến độ. */
function GraderLine({ submission }: { submission: Submission }) {
  const { name, note } = graderDisplay(submission)
  if (!name) return null
  return (
    <p className="text-xs text-muted-foreground">
      Người chấm: <span className="font-semibold text-foreground">{name}</span>
      {note ? ` · ${note}` : ''}
    </p>
  )
}

function graderStatusLabel(status: GraderScore['status']): string {
  return status === 'done' ? 'Đã chấm' : status === 'grading' ? 'Nháp' : 'Chưa chấm'
}

/**
 * Bảng điểm các người chấm của bài (lịch có danh sách người chấm): mọi người chấm mọi bài và thấy
 * điểm của nhau; điểm của bài = trung bình các người đã chấm xong.
 */
function GraderScoresPanel({
  submission,
  meId,
  formatTotal,
}: {
  submission: Submission
  meId: string | undefined
  formatTotal: (total: number | null | undefined) => string
}) {
  const scores = submission.graderScores
  if (scores.length === 0) return null
  const overall = submission.overall
  const doneCount = scores.filter((g) => g.status === 'done').length
  return (
    <section className="rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Users className="h-4 w-4 text-button" aria-hidden="true" />
          Điểm các người chấm
        </p>
        <p className="text-sm text-muted-foreground">
          Điểm của bài (TB {doneCount} người):{' '}
          <span className="font-bold tabular-nums text-foreground">
            {overall?.status === 'done' ? formatTotal(overall.totalScore) : '—'}
          </span>
        </p>
      </div>
      <ul className="mt-3 divide-y divide-border/70">
        {scores.map((g) => {
          const isMe = g.graderUserId === meId
          return (
            <li key={g.graderUserId} className="py-2 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium text-foreground">
                  {displayPersonName(g.graderName ?? 'Người chấm')}
                  {isMe ? <span className="text-muted-foreground"> (bạn)</span> : null}
                  {!g.inGraderList ? (
                    <span className="text-xs text-muted-foreground"> · đã rời danh sách</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-2">
                  <Badge
                    variant={
                      g.status === 'done' ? 'success' : g.status === 'grading' ? 'warning' : 'muted'
                    }
                    className="text-[11px]"
                  >
                    {graderStatusLabel(g.status)}
                  </Badge>
                  <span className="min-w-14 text-right font-bold tabular-nums text-foreground">
                    {g.status === 'pending' ? '—' : formatTotal(g.totalScore)}
                  </span>
                </span>
              </div>
              {!isMe && g.note?.trim() ? (
                <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{g.note}</p>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Điểm + nhận xét câu này của những người chấm khác. */
function OtherGradersQuestionScores({
  others,
  questionId,
  format,
  criteria = [],
}: {
  others: GraderScore[]
  questionId: string
  format: FormatQuestionScore
  /** Tiêu chí chấm của lịch — kèm điểm từng tiêu chí của người chấm khác. */
  criteria?: readonly GradingCriterion[]
}) {
  const items = others.flatMap((g) => {
    if (g.status === 'pending') return []
    const entry = (g.grades as Record<string, { score?: unknown; note?: unknown }> | null)?.[
      questionId
    ]
    if (typeof entry?.score !== 'number') return []
    const breakdown = criteriaScoreItems(criteria, storedCriteriaScores(entry))
      .map((i) => `${i.label} ${formatPoints(i.score)}/${formatPoints(i.maxPoints)}`)
      .join(' · ')
    return [
      {
        id: g.graderUserId,
        name: displayPersonName(g.graderName ?? 'Người chấm'),
        score: format(entry.score),
        breakdown,
        note: typeof entry.note === 'string' ? entry.note.trim() : '',
        draft: g.status === 'grading',
      },
    ]
  })
  if (items.length === 0) return null
  return (
    <div className="mt-3 space-y-1 rounded-lg border border-dashed border-border bg-card px-3 py-2 text-xs">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Người chấm khác
      </p>
      {items.map((i) => (
        <p key={i.id} className="text-muted-foreground">
          <span className="font-semibold text-foreground">{i.name}</span>:{' '}
          <span className="font-semibold tabular-nums text-foreground">{i.score}</span>
          {i.breakdown ? ` (${i.breakdown})` : ''}
          {i.draft ? ' (nháp)' : ''}
          {i.note ? ` — ${i.note}` : ''}
        </p>
      ))}
    </div>
  )
}

function SubmissionHeader({
  submission,
  paperCode,
  scoreLabel,
}: {
  submission: Submission
  paperCode: string
  scoreLabel?: string
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
      <div className="min-w-0 space-y-0.5">
        <h2 className="truncate text-lg font-bold text-foreground">{submission.fullName}</h2>
        <p className="text-sm text-muted-foreground">
          {submission.teamGroup ?? '—'} · Đề {paperCode} · Nộp lúc{' '}
          {new Date(submission.updatedAt).toLocaleString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
          })}
        </p>
        <GraderLine submission={submission} />
      </div>
      <StatusBadge submission={submission} label={scoreLabel} />
    </div>
  )
}

/** Câu hỏi + gợi ý (thu gọn) + câu trả lời; phần chấm truyền qua `children`. */
function QuestionBlock({
  index,
  stem,
  answer,
  aside,
  graded,
  children,
}: {
  index: number
  stem: string
  answer: ReactNode
  /** Nhãn bên phải tiêu đề câu (vd. điểm đã chấm). */
  aside?: ReactNode
  graded: boolean
  children?: ReactNode
}) {
  const { question, hint } = useMemo(() => splitQuestionHint(stem), [stem])
  return (
    <section
      className={cn(
        'overflow-hidden rounded-xl border bg-card',
        graded ? 'border-border' : 'border-warning/40'
      )}
    >
      <header className="space-y-2 bg-muted/40 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <p className="whitespace-pre-line text-sm font-semibold leading-relaxed text-foreground">
            <span className="mr-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-button px-1.5 text-xs font-bold text-button-foreground">
              {index + 1}
            </span>
            {question}
          </p>
          {aside}
        </div>
        {hint && (
          <details className="group text-sm">
            <summary className="inline-flex cursor-pointer select-none items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span className="group-open:hidden">Xem gợi ý của câu hỏi</span>
              <span className="hidden group-open:inline">Ẩn gợi ý</span>
            </summary>
            <div className="mt-2 space-y-1 rounded-lg bg-card px-3 py-2 text-foreground/75">
              {hint.intro.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              {hint.items.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-5 marker:text-muted-foreground/60">
                  {hint.items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        )}
      </header>
      <div className="px-4 py-3">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Câu trả lời
        </p>
        {answer}
      </div>
      {children && <div className="border-t border-border bg-muted/20 px-4 py-3">{children}</div>}
    </section>
  )
}

function AnswerText({ text }: { text: string }) {
  return text.trim() ? (
    <p className="max-w-[75ch] whitespace-pre-wrap text-sm leading-7 text-foreground">{text}</p>
  ) : (
    <p className="text-sm italic text-muted-foreground">(Không trả lời)</p>
  )
}

/** Thanh tổng điểm + nút lưu, dính đáy màn hình khi cuộn trong bài. */
function SaveBar({
  summary,
  isPending,
  onSave,
  canGrade = true,
}: {
  summary: ReactNode
  isPending: boolean
  onSave: (status: SaveStatus) => void
  /** false = không nằm trong danh sách người chấm → chỉ xem. */
  canGrade?: boolean
}) {
  if (!canGrade) {
    return (
      <div className="flex items-center gap-2 rounded-b-2xl border-t border-border bg-muted/40 px-5 py-3 text-sm text-muted-foreground">
        <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
        Bạn không nằm trong danh sách người chấm của lịch thi này — chỉ xem, không chấm được.
      </div>
    )
  }
  return (
    <div className="sticky bottom-0 z-10 -mx-px flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-border bg-card/95 py-3 pl-5 pr-5 backdrop-blur sm:pr-24">
      <div className="text-sm text-muted-foreground">{summary}</div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onSave('grading')}
          disabled={isPending}
        >
          Lưu nháp
        </Button>
        <Button type="button" size="sm" onClick={() => onSave('done')} disabled={isPending}>
          {isPending ? 'Đang lưu...' : 'Lưu điểm'}
        </Button>
      </div>
    </div>
  )
}

function GraderNoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor="grader-note"
        className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        Nhận xét chung
      </label>
      <Textarea
        id="grader-note"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Nhận xét chung cho học viên..."
        className="min-h-[72px] bg-card text-sm"
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Chấm theo thang tiêu chí (%)                                        */
/* ------------------------------------------------------------------ */

function SubmissionGradingCard({ submission, onSaved }: GradingCardProps) {
  const paper = submission.examPaper
  const existingGrades = (submission.grades as Record<string, QuestionGrade>) ?? {}
  const [essayCriteria, setEssayCriteria] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {}
    for (const q of paper?.questions ?? []) {
      const existing = q.type === 'essay' ? existingGrades[q.id] : undefined
      if (existing) init[q.id] = existing.criteria ?? []
    }
    return init
  })
  const [gradedEssayIds, setGradedEssayIds] = useState<Set<string>>(
    () => new Set(Object.keys(essayCriteria))
  )
  const [graderNote, setGraderNote] = useState(submission.graderNote ?? '')
  const gradeSubmission = useGradeSubmission()
  const meId = useAuthStore((st) => st.user?.id)
  const others = submission.graderScores.filter((g) => g.graderUserId !== meId)
  const formatPercent = (score: number | null | undefined) =>
    score == null ? '—' : `${formatPoints(score)}%`

  const questions = paper?.questions ?? []
  const mcqQuestions = questions.filter((q) => q.type === 'mcq')
  const essayQuestions = questions.filter((q) => q.type === 'essay')

  const essayScoreFor = (q: (typeof essayQuestions)[number]) =>
    essayScoreFromCriteria(
      q.criteriaWeights ?? DEFAULT_ESSAY_CRITERIA_WEIGHTS,
      essayCriteria[q.id] ?? []
    )

  const toggleCriteria = (qId: string, criteriaId: string) => {
    setGradedEssayIds((prev) => new Set(prev).add(qId))
    setEssayCriteria((prev) => {
      const current = prev[qId] ?? []
      const next = current.includes(criteriaId)
        ? current.filter((c) => c !== criteriaId)
        : [...current, criteriaId]
      return { ...prev, [qId]: next }
    })
  }

  const markAsZero = (qId: string) => {
    setGradedEssayIds((prev) => new Set(prev).add(qId))
    setEssayCriteria((prev) => ({ ...prev, [qId]: [] }))
  }

  // Mỗi câu quy về thang 100%: trắc nghiệm đúng = 100%, tự luận = tổng % tiêu chí đạt.
  // Điểm bài = trung bình cộng % của tất cả câu hỏi.
  const preview = useMemo(() => {
    const count = mcqQuestions.length + essayQuestions.length
    let sum = 0
    for (const q of mcqQuestions) sum += (existingGrades[q.id]?.score ?? 0) > 0 ? 100 : 0
    for (const q of essayQuestions) sum += essayScoreFor(q)
    return count > 0 ? Math.round(sum / count) : 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mcqQuestions, essayQuestions, existingGrades, essayCriteria])

  const save = (status: SaveStatus) => {
    const grades: Record<string, QuestionGrade> = { ...existingGrades }
    for (const q of essayQuestions) {
      grades[q.id] = { score: essayScoreFor(q), criteria: essayCriteria[q.id] ?? [] }
    }
    gradeSubmission.mutate(
      { submissionId: submission.id, graderNote, status, grades, totalScore: preview },
      {
        onSuccess: () => {
          toast.success(status === 'done' ? 'Đã lưu điểm' : 'Đã lưu nháp')
          onSaved?.(status)
        },
        onError: () => toast.error('Có lỗi xảy ra, vui lòng thử lại'),
      }
    )
  }

  if (!paper) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-sm font-semibold text-foreground">{submission.fullName}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Bài nộp này không dùng đề thi chuẩn (dùng bộ câu hỏi cũ) — chấm ở màn chấm bài thông
          thường.
        </p>
      </div>
    )
  }

  return (
    <article className="rounded-2xl border border-border bg-card shadow-sm">
      <SubmissionHeader
        submission={submission}
        paperCode={paper.code}
        scoreLabel={`${submission.totalScore != null ? Math.round(submission.totalScore) : preview}%`}
      />
      <div className="space-y-4 p-5">
        <GraderScoresPanel submission={submission} meId={meId} formatTotal={formatPercent} />
        {questions.map((q, idx) => {
          const answer = questionAnswerText(submission.answers, q.id)
          if (q.type === 'mcq') {
            const graded = existingGrades[q.id]
            const correct = (graded?.score ?? 0) > 0
            return (
              <QuestionBlock
                key={q.id}
                index={idx}
                stem={q.stem}
                graded
                answer={<AnswerText text={answer} />}
                aside={
                  graded ? (
                    correct ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-danger" />
                    )
                  ) : null
                }
              />
            )
          }
          const weights = q.criteriaWeights ?? DEFAULT_ESSAY_CRITERIA_WEIGHTS
          const selected = essayCriteria[q.id] ?? []
          const isGraded = gradedEssayIds.has(q.id)
          return (
            <QuestionBlock
              key={q.id}
              index={idx}
              stem={q.stem}
              graded={isGraded}
              answer={<AnswerText text={answer} />}
              aside={
                isGraded ? (
                  <span className="shrink-0 rounded-full bg-button/10 px-2.5 py-0.5 text-sm font-bold text-button">
                    {essayScoreFor(q)}%
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-semibold text-warning">Chưa chấm</span>
                )
              }
            >
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-danger">
                  <Checkbox
                    checked={isGraded && selected.length === 0}
                    onCheckedChange={() => markAsZero(q.id)}
                  />
                  Không đạt / 0đ
                </label>
                {ESSAY_CRITERIA.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-2 font-medium">
                    <Checkbox
                      checked={selected.includes(c.id)}
                      onCheckedChange={() => toggleCriteria(q.id, c.id)}
                    />
                    {c.label} ({weights[c.id]}%)
                  </label>
                ))}
              </div>
              <OtherGradersQuestionScores
                others={others}
                questionId={q.id}
                format={(score) => `${formatPoints(score)}%`}
              />
            </QuestionBlock>
          )
        })}
        <GraderNoteField value={graderNote} onChange={setGraderNote} />
        <FeedbackPanel submissionId={submission.id} />
      </div>
      <SaveBar
        isPending={gradeSubmission.isPending}
        onSave={save}
        canGrade={submission.canGrade}
        summary={
          <>
            Điểm dự kiến: <span className="text-base font-bold text-foreground">{preview}%</span>
          </>
        }
      />
    </article>
  )
}

/* ------------------------------------------------------------------ */
/* Chấm theo điểm: mỗi câu /10, điểm bài = TỔNG                       */
/* ------------------------------------------------------------------ */

type PaperOf<S> = S extends { examPaper?: infer P } ? NonNullable<P> : never
type PointsGrade = {
  score?: number
  auto?: boolean
  note?: string
  criteria?: string[]
  /** Điểm từng tiêu chí chấm của lịch thi (lịch có tiêu chí chấm). */
  criteriaScores?: Record<string, number>
}

/**
 * Điểm thang 10 đã lưu của câu tự luận. Điểm chấm theo tiêu chí % (có `criteria`, hoặc > 10 —
 * bài chấm nhầm ở màn chấm cũ) không phải thang 10 → coi như chưa chấm để người chấm nhập lại.
 */
function storedEssayPoints(g: PointsGrade | undefined): number | null {
  if (typeof g?.score !== 'number' || Array.isArray(g.criteria)) return null
  return g.score <= MAX_QUESTION_POINTS ? g.score : null
}

const QUICK_SCORES = Array.from({ length: MAX_QUESTION_POINTS + 1 }, (_, i) => i)

/** Nút chọn nhanh điểm một tiêu chí: 0, 1, … phần nguyên của điểm tối đa (+ điểm tối đa nếu lẻ). */
function criterionQuickScores(max: number): number[] {
  const values = Array.from({ length: Math.floor(max) + 1 }, (_, i) => i)
  return Number.isInteger(max) ? values : [...values, max]
}

/** Chấm một câu tự luận theo tiêu chí chấm của lịch: mỗi tiêu chí chọn nhanh / nhập điểm. */
function CriteriaScoreInputs({
  criteria,
  inputs,
  onChange,
  idPrefix,
  questionIndex,
  questionScore,
}: {
  criteria: readonly GradingCriterion[]
  inputs: Readonly<Record<string, string>>
  onChange: (criterionId: string, value: string) => void
  idPrefix: string
  questionIndex: number
  /** Tổng điểm câu (đủ mọi tiêu chí); null = chưa đủ. */
  questionScore: number | null
}) {
  const filled = criteria.filter((c) => (inputs[c.id] ?? '').trim() !== '').length
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Điểm theo tiêu chí
      </p>
      <ul className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border bg-card">
        {criteria.map((c) => {
          const id = `${idPrefix}-${c.id}`
          const value = parseQuestionScore(inputs[c.id] ?? '', c.maxPoints)
          return (
            <li
              key={c.id}
              className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:gap-3"
            >
              <label
                htmlFor={id}
                className="min-w-0 text-sm font-semibold text-foreground sm:w-64 sm:shrink-0"
              >
                {c.label}
                <span className="ml-1 font-normal text-muted-foreground">
                  · tối đa {formatPoints(c.maxPoints)}
                </span>
              </label>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div
                  className="flex flex-wrap gap-1"
                  role="group"
                  aria-label={`Chọn nhanh điểm "${c.label}" câu ${questionIndex + 1}`}
                >
                  {criterionQuickScores(c.maxPoints).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChange(c.id, formatPoints(n))}
                      className={cn(
                        'h-8 min-w-8 rounded-md border px-1.5 text-sm font-semibold tabular-nums transition-colors',
                        value === n
                          ? 'border-button bg-button text-button-foreground'
                          : 'border-border bg-card text-foreground hover:border-button/50 hover:bg-button/5'
                      )}
                    >
                      {formatPoints(n)}
                    </button>
                  ))}
                </div>
                <div className="relative w-20">
                  <Input
                    id={id}
                    inputMode="decimal"
                    value={inputs[c.id] ?? ''}
                    onChange={(e) => onChange(c.id, e.target.value)}
                    onBlur={() => onChange(c.id, value == null ? '' : formatPoints(value))}
                    placeholder="0"
                    aria-label={`Điểm "${c.label}" câu ${questionIndex + 1} (có thể nhập số lẻ)`}
                    className="h-8 bg-card pr-8 text-sm font-semibold tabular-nums"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    /{formatPoints(c.maxPoints)}
                  </span>
                </div>
              </div>
            </li>
          )
        })}
        <li className="flex items-center justify-between gap-3 bg-muted/40 px-3 py-2">
          <span className="text-sm font-semibold text-foreground">Tổng điểm câu</span>
          {questionScore != null ? (
            <span className="text-base font-bold tabular-nums text-button">
              {formatPoints(questionScore)}/{MAX_QUESTION_POINTS}
            </span>
          ) : (
            <span className="text-xs font-semibold text-warning">
              Đã nhập {filled}/{criteria.length} tiêu chí
            </span>
          )}
        </li>
      </ul>
    </div>
  )
}

/**
 * Chấm đề thông thường (đề tắt thang tiêu chí): mỗi câu tự luận tối đa 10 điểm + nhận xét riêng
 * (lưu grades[qId] = { score, note }). Trắc nghiệm tự chấm: đúng được `points` của câu.
 * Điểm bài = TỔNG điểm các câu, lưu nguyên vào total_score (điểm tối đa = `paperMaxPoints`).
 *
 * Lịch thi có tiêu chí chấm (`examQuestions.gradingCriteria`, tổng tối đa 10): câu tự luận chấm
 * điểm từng tiêu chí, điểm câu = tổng (lưu thêm `criteriaScores`). Câu đã chấm thẳng điểm trước khi
 * lịch có tiêu chí giữ nguyên điểm cũ cho tới khi người chấm nhập điểm tiêu chí.
 */
function PointsGradingCard({
  submission,
  paper,
  onSaved,
}: GradingCardProps & { paper: PaperOf<Submission> }) {
  const existingGrades = (submission.grades as Record<string, PointsGrade> | null) ?? {}
  const questions = paper.questions
  const maxPoints = paperMaxPoints(questions)
  const criteria = useMemo(
    () => readGradingCriteria(submission.schedule?.examQuestions),
    [submission.schedule?.examQuestions]
  )
  const byCriteria = criteria.length > 0
  const [scores, setScores] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {}
    for (const q of questions) {
      const points = q.type === 'essay' ? storedEssayPoints(existingGrades[q.id]) : null
      if (points != null) init[q.id] = formatPoints(points)
    }
    return init
  })
  const [criteriaInputs, setCriteriaInputs] = useState<Record<string, Record<string, string>>>(
    () => {
      const init: Record<string, Record<string, string>> = {}
      for (const q of questions) {
        const stored = q.type === 'essay' ? storedCriteriaScores(existingGrades[q.id]) : null
        if (stored) {
          init[q.id] = Object.fromEntries(
            Object.entries(stored).map(([id, v]) => [id, formatPoints(v)])
          )
        }
      }
      return init
    }
  )
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, existingGrades[q.id]?.note ?? '']))
  )
  const [graderNote, setGraderNote] = useState(submission.graderNote ?? '')
  const gradeSubmission = useGradeSubmission()
  const meId = useAuthStore((st) => st.user?.id)
  const others = submission.graderScores.filter((g) => g.graderUserId !== meId)

  // Trắc nghiệm: chấm lại theo điểm hiện tại của câu (bài nộp lúc đề còn chấm theo % lưu score = 1)
  const mcqScore = (q: (typeof questions)[number]) =>
    (existingGrades[q.id]?.score ?? 0) > 0 ? q.points : 0
  /** Điểm thẳng đã lưu trước khi lịch có tiêu chí chấm (câu chưa có điểm tiêu chí nào). */
  const legacyEssayScore = (q: (typeof questions)[number]) =>
    storedCriteriaScores(existingGrades[q.id]) ? null : storedEssayPoints(existingGrades[q.id])
  const hasCriteriaInput = (qId: string) =>
    criteria.some((c) => (criteriaInputs[qId]?.[c.id] ?? '').trim() !== '')
  const essayScore = (q: (typeof questions)[number]) => {
    if (!byCriteria) return parseQuestionScore(scores[q.id] ?? '', MAX_QUESTION_POINTS)
    if (!hasCriteriaInput(q.id)) return legacyEssayScore(q)
    return criteriaQuestionScore(criteria, criteriaInputs[q.id] ?? {})
  }

  const total = sumPoints(
    questions.map((q) => (q.type === 'mcq' ? mcqScore(q) : (essayScore(q) ?? 0)))
  )
  const essays = questions.filter((q) => q.type === 'essay')
  const ungradedEssays = essays.filter((q) => essayScore(q) == null)

  const setScore = (qId: string, value: string) => setScores((prev) => ({ ...prev, [qId]: value }))
  const setCriterionScore = (qId: string, criterionId: string, value: string) =>
    setCriteriaInputs((prev) => ({ ...prev, [qId]: { ...prev[qId], [criterionId]: value } }))

  const save = (status: SaveStatus) => {
    if (status === 'done' && ungradedEssays.length > 0) {
      toast.error(
        byCriteria
          ? `Còn ${ungradedEssays.length} câu tự luận chưa nhập đủ điểm các tiêu chí`
          : `Còn ${ungradedEssays.length} câu tự luận chưa nhập điểm`
      )
      return
    }
    const grades: Record<string, PointsGrade> = { ...existingGrades }
    for (const q of questions) {
      const note = notes[q.id]?.trim()
      const score = q.type === 'mcq' ? mcqScore(q) : essayScore(q)
      const next: PointsGrade = q.type === 'mcq' ? { ...existingGrades[q.id], auto: true } : {}
      delete next.note
      if (q.type === 'essay' && byCriteria) {
        // Lưu cả điểm tiêu chí đã nhập dở (nháp); điểm câu chỉ có khi đủ mọi tiêu chí.
        const parsed = parsedCriteriaInputs(criteria, criteriaInputs[q.id] ?? {})
        if (Object.keys(parsed).length > 0) next.criteriaScores = parsed
      }
      if (score != null) next.score = score
      if (note) next.note = note
      if (Object.keys(next).length === 0) delete grades[q.id]
      else grades[q.id] = next
    }
    gradeSubmission.mutate(
      {
        submissionId: submission.id,
        graderNote,
        status,
        grades,
        totalScore: pointsToStoredScore(total, maxPoints),
      },
      {
        onSuccess: () => {
          toast.success(status === 'done' ? 'Đã lưu điểm' : 'Đã lưu nháp')
          onSaved?.(status)
        },
        onError: () => toast.error('Có lỗi xảy ra, vui lòng thử lại'),
      }
    )
  }

  return (
    <article className="rounded-2xl border border-border bg-card shadow-sm">
      <SubmissionHeader
        submission={submission}
        paperCode={paper.code}
        scoreLabel={formatTotalScore(submission.totalScore, false, maxPoints)}
      />
      <div className="space-y-4 p-5">
        <GraderScoresPanel
          submission={submission}
          meId={meId}
          formatTotal={(total) => formatTotalScore(total, false, maxPoints)}
        />
        {questions.map((q, idx) => {
          const answer = questionAnswerText(submission.answers, q.id)
          const noteId = `${submission.id}-${q.id}-note`
          if (q.type === 'mcq') {
            const score = mcqScore(q)
            return (
              <QuestionBlock
                key={q.id}
                index={idx}
                stem={q.stem}
                graded
                answer={<AnswerText text={answer} />}
                aside={
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums',
                      score > 0 ? 'bg-success-muted text-success' : 'bg-danger-muted text-danger'
                    )}
                  >
                    {score > 0 ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    {formatPoints(score)}/{formatPoints(q.points)}
                  </span>
                }
              >
                <Input
                  id={noteId}
                  value={notes[q.id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Nhận xét cho câu này (không bắt buộc)"
                  aria-label={`Nhận xét câu ${idx + 1}`}
                  className="h-9 bg-card text-sm"
                />
              </QuestionBlock>
            )
          }
          const score = essayScore(q)
          const scoreId = `${submission.id}-${q.id}-score`
          return (
            <QuestionBlock
              key={q.id}
              index={idx}
              stem={q.stem}
              graded={score != null}
              answer={<AnswerText text={answer} />}
              aside={
                score != null ? (
                  <span className="shrink-0 rounded-full bg-button/10 px-2.5 py-0.5 text-sm font-bold tabular-nums text-button">
                    {formatPoints(score)}/{MAX_QUESTION_POINTS}
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-semibold text-warning">Chưa chấm</span>
                )
              }
            >
              <div className="space-y-2.5">
                {byCriteria ? (
                  <>
                    <CriteriaScoreInputs
                      criteria={criteria}
                      inputs={criteriaInputs[q.id] ?? {}}
                      onChange={(criterionId, value) => setCriterionScore(q.id, criterionId, value)}
                      idPrefix={scoreId}
                      questionIndex={idx}
                      questionScore={score}
                    />
                    {!hasCriteriaInput(q.id) && score != null ? (
                      <p className="rounded-lg bg-warning-muted/60 px-3 py-2 text-xs text-foreground">
                        Câu này đã được chấm{' '}
                        <span className="font-semibold tabular-nums">
                          {formatPoints(score)}/{MAX_QUESTION_POINTS}
                        </span>{' '}
                        trước khi lịch có tiêu chí chấm — giữ nguyên điểm cũ, hoặc nhập điểm từng
                        tiêu chí để chấm lại.
                      </p>
                    ) : null}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={scoreId}
                      className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Điểm
                    </label>
                    <div
                      className="flex flex-wrap gap-1"
                      role="group"
                      aria-label={`Chọn nhanh điểm câu ${idx + 1}`}
                    >
                      {QUICK_SCORES.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setScore(q.id, String(n))}
                          className={cn(
                            'h-8 w-8 rounded-md border text-sm font-semibold tabular-nums transition-colors',
                            score === n
                              ? 'border-button bg-button text-button-foreground'
                              : 'border-border bg-card text-foreground hover:border-button/50 hover:bg-button/5'
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-20">
                      <Input
                        id={scoreId}
                        inputMode="decimal"
                        value={scores[q.id] ?? ''}
                        onChange={(e) => setScore(q.id, e.target.value)}
                        onBlur={() => {
                          const v = essayScore(q)
                          setScore(q.id, v == null ? '' : formatPoints(v))
                        }}
                        placeholder="7,5"
                        aria-label={`Điểm câu ${idx + 1} (có thể nhập số lẻ)`}
                        className="h-8 bg-card pr-8 text-sm font-semibold tabular-nums"
                      />
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                        /{MAX_QUESTION_POINTS}
                      </span>
                    </div>
                  </div>
                )}
                <Textarea
                  id={noteId}
                  value={notes[q.id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Nhận xét cho câu này..."
                  aria-label={`Nhận xét câu ${idx + 1}`}
                  className="min-h-[52px] bg-card text-sm"
                />
              </div>
              <OtherGradersQuestionScores
                others={others}
                questionId={q.id}
                format={(v) => `${formatPoints(v)}/${MAX_QUESTION_POINTS}`}
                criteria={criteria}
              />
            </QuestionBlock>
          )
        })}
        <GraderNoteField value={graderNote} onChange={setGraderNote} />
        <FeedbackPanel submissionId={submission.id} />
      </div>
      <SaveBar
        isPending={gradeSubmission.isPending}
        onSave={save}
        canGrade={submission.canGrade}
        summary={
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span>
              Tổng điểm:{' '}
              <span className="text-lg font-bold tabular-nums text-foreground">
                {formatPoints(total)}
              </span>
              <span className="font-semibold">/{formatPoints(maxPoints)}</span>
            </span>
            <span className={ungradedEssays.length > 0 ? 'text-warning' : 'text-success'}>
              Đã chấm {essays.length - ungradedEssays.length}/{essays.length} câu tự luận
            </span>
          </span>
        }
      />
    </article>
  )
}

/** Bộ chấm của bài nộp dùng đề chuẩn — theo cấu hình đề: chấm theo điểm hoặc thang tiêu chí (%). */
export function PaperGradingCard({ submission, onSaved }: GradingCardProps) {
  return submission.examPaper?.useCriteriaScale === false ? (
    <PointsGradingCard submission={submission} paper={submission.examPaper} onSaved={onSaved} />
  ) : (
    <SubmissionGradingCard submission={submission} onSaved={onSaved} />
  )
}

/* ------------------------------------------------------------------ */
/* Màn chấm: danh sách bài bên trái, chấm từng bài bên phải           */
/* ------------------------------------------------------------------ */

type StatusFilter = 'todo' | 'grading' | 'done' | 'all'
const STATUS_FILTERS: Array<{ id: StatusFilter; label: string; dot: string }> = [
  { id: 'todo', label: 'Chưa chấm', dot: 'bg-muted-foreground/40' },
  { id: 'grading', label: 'Nháp', dot: 'bg-warning' },
  { id: 'done', label: 'Đã chấm', dot: 'bg-success' },
  { id: 'all', label: 'Tất cả', dot: 'bg-foreground/70' },
]

function matchesFilter(s: Submission, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'todo') return s.status === 'pending'
  return s.status === filter
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

function listScoreLabel(s: Submission): string | null {
  if (s.status !== 'done' || s.totalScore == null) return null
  const paper = s.examPaper
  if (paper?.useCriteriaScale === false) {
    return formatTotalScore(s.totalScore, false, paperMaxPoints(paper.questions))
  }
  return `${Math.round(s.totalScore)}%`
}

function SubmissionListItem({
  submission,
  active,
  onSelect,
}: {
  submission: Submission
  active: boolean
  onSelect: () => void
}) {
  const score = listScoreLabel(submission)
  const dot =
    submission.status === 'done'
      ? 'bg-success'
      : submission.status === 'grading'
        ? 'bg-warning'
        : 'bg-muted-foreground/40'
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
        active ? 'bg-button/10 ring-1 ring-button/40' : 'hover:bg-muted/60'
      )}
    >
      <span className={cn('h-2 w-2 shrink-0 rounded-full', dot)} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-sm',
            active ? 'font-semibold text-foreground' : 'font-medium text-foreground'
          )}
        >
          {submission.fullName}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {submission.teamGroup ?? '—'}
          {submission.examPaper ? ` · ${submission.examPaper.code}` : ''}
        </span>
      </span>
      {score ? (
        <span className="shrink-0 text-xs font-bold tabular-nums text-success">{score}</span>
      ) : submission.status === 'grading' ? (
        <span className="shrink-0 text-xs font-semibold text-warning">Nháp</span>
      ) : null}
    </button>
  )
}

export function EditorExamGradingScreen({ scheduleId }: { scheduleId: string }) {
  // `mine`: người chấm của lịch thấy trạng thái / điểm của chính mình (Chưa chấm / Nháp / Đã chấm).
  const { data: rawSubmissions = [], isLoading } = useManagerSubmissions({ scheduleId, mine: true })
  const userId = useAuthStore((s) => s.user?.id)
  const [filter, setFilter] = useState<StatusFilter>('todo')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Bài mới vào thi (chưa nộp) không có gì để chấm. Sắp theo tên cho dễ dò.
  const submissions = useMemo(
    () =>
      rawSubmissions
        .filter((s) => s.status !== 'started')
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi')),
    [rawSubmissions]
  )
  const counts = useMemo(
    () =>
      Object.fromEntries(
        STATUS_FILTERS.map((f) => [f.id, submissions.filter((s) => matchesFilter(s, f.id)).length])
      ) as Record<StatusFilter, number>,
    [submissions]
  )
  const visible = useMemo(() => {
    const q = normalize(query.trim())
    return submissions.filter(
      (s) =>
        matchesFilter(s, filter) &&
        (!q || normalize(`${s.fullName} ${s.teamGroup ?? ''}`).includes(q))
    )
  }, [submissions, filter, query])

  // Chưa chọn (hoặc bài đã chọn không còn) → mở sẵn bài đầu danh sách đang lọc, ưu tiên bài chưa chấm.
  const selected =
    submissions.find((s) => s.id === selectedId) ??
    visible[0] ??
    submissions.find((s) => s.status !== 'done') ??
    submissions[0] ??
    null
  const isGrader = !!userId && submissions.some((s) => s.graderUserIds.includes(userId))
  const viewOnly = submissions.length > 0 && submissions.every((s) => !s.canGrade)
  const scheduleTopic = submissions[0]?.schedule?.topic ?? rawSubmissions[0]?.schedule?.topic

  const position = selected ? visible.findIndex((s) => s.id === selected.id) : -1
  const goTo = (id: string | undefined) => {
    if (!id) return
    setSelectedId(id)
    document
      .getElementById('grading-detail')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // Lưu điểm xong → sang bài chưa chấm kế tiếp (theo thứ tự danh sách).
  const handleSaved = (status: SaveStatus) => {
    if (status !== 'done' || !selected) return
    const order = submissions
    const start = order.findIndex((s) => s.id === selected.id)
    const next = [...order.slice(start + 1), ...order.slice(0, start)].find(
      (s) => s.status !== 'done'
    )
    if (next) goTo(next.id)
  }

  const done = counts.done
  const total = submissions.length
  const percent = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <>
      <Breadcrumb
        items={[{ label: 'Chấm bài thi', href: '/manager/grading' }, { label: 'Chấm bài' }]}
      />
      <PageHeader
        title={scheduleTopic ?? 'Chấm bài thi'}
        description={
          viewOnly
            ? 'Bạn không nằm trong danh sách người chấm của lịch thi này — chỉ xem bài và điểm của các người chấm.'
            : 'Mỗi người chấm chấm tất cả các bài; điểm của bài là trung bình các người đã chấm. Trạng thái bên trái là của bạn — lưu điểm xong sẽ tự chuyển sang bài bạn chưa chấm tiếp theo.'
        }
        actions={
          isGrader ? (
            <ExportAssignedGradingButton count={submissions.length} scheduleId={scheduleId} />
          ) : undefined
        }
      />
      {isLoading ? (
        <SkeletonSubmissionCardList count={3} />
      ) : total === 0 ? (
        <EmptyState title="Chưa có bài để chấm" description="Chưa có bài nộp nào ở lịch thi này." />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)]">
            <div className="space-y-3 border-b border-border p-4">
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-semibold text-foreground">Tiến độ chấm</p>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    <span className="font-bold text-foreground">{done}</span>/{total} bài
                  </p>
                </div>
                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Tiến độ chấm"
                >
                  <div
                    className="h-full rounded-full bg-success transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm tên hoặc team..."
                  aria-label="Tìm bài theo tên hoặc team"
                  className="h-9 pl-8 text-sm"
                />
              </div>
              <div
                className="grid grid-cols-2 gap-1.5"
                role="tablist"
                aria-label="Lọc bài theo trạng thái chấm"
              >
                {STATUS_FILTERS.map((f) => {
                  const active = filter === f.id
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(f.id)}
                      className={cn(
                        'flex items-center gap-2 whitespace-nowrap rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006C49]/30',
                        active
                          ? 'border-[#006C49] bg-[#006C49] text-white shadow-sm'
                          : 'border-border bg-card text-muted-foreground hover:border-[#006C49]/40 hover:text-foreground'
                      )}
                    >
                      <span
                        className={cn('h-2 w-2 shrink-0 rounded-full', active ? 'bg-white' : f.dot)}
                        aria-hidden="true"
                      />
                      <span className="flex-1">{f.label}</span>
                      <span
                        className={cn(
                          'min-w-6 rounded-full px-1.5 py-px text-center text-[11px] font-bold tabular-nums',
                          active ? 'bg-white/20 text-white' : 'bg-muted text-foreground'
                        )}
                      >
                        {counts[f.id]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="max-h-80 flex-1 space-y-0.5 overflow-y-auto p-2 lg:max-h-none">
              {visible.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {filter === 'todo' && !query ? 'Bạn đã chấm hết bài 🎉' : 'Không có bài phù hợp.'}
                </p>
              ) : (
                visible.map((s) => (
                  <SubmissionListItem
                    key={s.id}
                    submission={s}
                    active={s.id === selected?.id}
                    onSelect={() => goTo(s.id)}
                  />
                ))
              )}
            </div>
          </aside>

          <div id="grading-detail" className="min-w-0 scroll-mt-4 space-y-3">
            {selected ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={position <= 0}
                    onClick={() => goTo(visible[position - 1]?.id)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Bài trước
                  </Button>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {position >= 0 ? `Bài ${position + 1}/${visible.length}` : 'Ngoài bộ lọc'}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={position < 0 || position >= visible.length - 1}
                    onClick={() => goTo(visible[position + 1]?.id)}
                  >
                    Bài sau
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <PaperGradingCard key={selected.id} submission={selected} onSaved={handleSaved} />
              </>
            ) : (
              <EmptyState
                title="Chọn một bài"
                description="Chọn bài ở danh sách bên trái để chấm."
              />
            )}
          </div>
        </div>
      )}
    </>
  )
}
