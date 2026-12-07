import { type ComponentProps, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { Eye, EyeOff, FileText, Lightbulb, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ManagerScreenLayout } from '@/features/manager/components/ManagerHub/ManagerScreenLayout'
import { ExamManagementTabs } from '@/features/manager/components/ManagerHub/ExamManagementTabs'
import {
  BRAND_BTN_OUTLINE,
  BRAND_BTN_SOLID,
  BRAND_TEXT,
} from '@/components/shared/brandButtonStyles'
import { FormDialog } from '@/components/shared/FormDialog'
import { FormSection } from '@/components/shared/FormSection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { SkeletonSubmissionCardList } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/axios'
import {
  useCreateExamPaper,
  useDeleteExamPaper,
  useExamPapers,
  useUpdateExamPaper,
} from '@/features/exam-papers/hooks'
import type { ExamPaperInput, ExamPaperQuestionInput } from '@/features/exam-papers/api'
import { examPapersApi } from '@/features/exam-papers/api'
import {
  DEFAULT_ESSAY_CRITERIA_WEIGHTS,
  sumCriteriaWeights,
  type EssayCriteriaWeights,
} from '@/features/exam-papers/criteria'
import {
  composeQuestionStem,
  extractHintFromQuestion,
  hintToEditorText,
  splitQuestionHint,
} from '@/features/exam-papers/questionHint'
import { formatPoints, MAX_QUESTION_POINTS } from '@/features/exam-papers/scoring'
import { CriteriaWeightsField, NO_SPINNER } from './CriteriaWeightsField'

const OPTIONS_PER_MCQ = 4

// DB chỉ có một trường `stem`; form tách thành câu hỏi + gợi ý (mỗi dòng một ý)
// và ghép lại khi lưu (xem composeQuestionStem).
type QuestionText = { question: string; hint: string }
// `id`: câu đã có trong đề — gửi lại khi lưu để BE giữ nguyên id (bài nộp lưu câu trả lời theo id câu).
type SavedQuestionId = { id?: string }
// `points`: điểm khi trả lời đúng — chỉ dùng khi đề chấm theo điểm (tắt thang tiêu chí)
type McqDraft = QuestionText &
  SavedQuestionId & { options: string[]; correctIndex: number; points: number }
type EssayDraft = QuestionText & SavedQuestionId & { criteriaWeights: EssayCriteriaWeights }

function emptyMcq(): McqDraft {
  return {
    question: '',
    hint: '',
    options: Array.from({ length: OPTIONS_PER_MCQ }, () => ''),
    correctIndex: 0,
    points: MAX_QUESTION_POINTS,
  }
}

function emptyEssay(): EssayDraft {
  return { question: '', hint: '', criteriaWeights: { ...DEFAULT_ESSAY_CRITERIA_WEIGHTS } }
}

function textFromStem(stem: string): QuestionText {
  const { question, hint } = splitQuestionHint(stem)
  return { question, hint: hintToEditorText(hint) }
}

function absorbPastedHint<T extends QuestionText>(q: T): T {
  const moved = extractHintFromQuestion(q.question, q.hint)
  return moved.question === q.question
    ? q
    : { ...q, question: moved.question, hint: moved.hintText }
}

function AutoResizeTextarea({ className, value, ...props }: ComponentProps<typeof Textarea>) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [value])

  return (
    <Textarea
      {...props}
      ref={textareaRef}
      value={value}
      rows={1}
      className={cn('resize-none overflow-y-hidden break-words', className)}
    />
  )
}

function toDraft(
  questions: ExamPaperQuestionInput[],
  useCriteriaScale: boolean
): { mcq: McqDraft[]; essay: EssayDraft[] } {
  const mcq = questions
    .filter((q) => q.type === 'mcq')
    .map((q) => ({
      id: q.id,
      ...textFromStem(q.stem),
      options:
        q.options && q.options.length > 0
          ? [...q.options]
          : Array.from({ length: OPTIONS_PER_MCQ }, () => ''),
      correctIndex: q.correctIndex ?? 0,
      // Đề theo thang tiêu chí lưu points = 1 (không dùng) → khi chuyển sang chấm điểm, mặc định 10
      points: useCriteriaScale ? MAX_QUESTION_POINTS : q.points,
    }))
  const essay = questions
    .filter((q) => q.type === 'essay')
    .map((q) => ({
      id: q.id,
      ...textFromStem(q.stem),
      criteriaWeights: { ...DEFAULT_ESSAY_CRITERIA_WEIGHTS, ...(q.criteriaWeights ?? {}) },
    }))
  // Không ép sẵn câu trống — đề có thể chỉ gồm trắc nghiệm hoặc chỉ tự luận
  return { mcq, essay }
}

function toQuestions(
  mcq: McqDraft[],
  essay: EssayDraft[],
  useCriteriaScale: boolean
): ExamPaperQuestionInput[] {
  return [
    ...mcq.map((q, idx) => ({
      id: q.id,
      type: 'mcq' as const,
      stem: composeQuestionStem(q.question, q.hint),
      options: q.options,
      correctIndex: q.correctIndex,
      // Thang tiêu chí: đúng = 100% bất kể points (giữ 1 như trước); chấm điểm: đúng được `points`
      points: useCriteriaScale ? 1 : q.points,
      sortOrder: idx,
    })),
    ...essay.map((q, idx) => ({
      id: q.id,
      type: 'essay' as const,
      stem: composeQuestionStem(q.question, q.hint),
      options: null,
      correctIndex: null,
      // Thang tiêu chí: chấm thuần theo % tiêu chí; chấm điểm: điểm tối đa của câu là 10.
      // criteriaWeights vẫn gửi kèm để bật lại thang tiêu chí không mất % đã chỉnh.
      points: useCriteriaScale ? 1 : MAX_QUESTION_POINTS,
      criteriaWeights: q.criteriaWeights,
      sortOrder: mcq.length + idx,
    })),
  ]
}

function PaperBuilderForm({
  initial,
  onCancel,
  onSubmit,
  isSaving,
}: {
  initial: {
    code: string
    title: string
    description: string
    isActive: boolean
    passScore: number
    useCriteriaScale: boolean
    questions: ExamPaperQuestionInput[]
  }
  onCancel: () => void
  onSubmit: (input: ExamPaperInput) => void
  isSaving: boolean
}) {
  const [code, setCode] = useState(initial.code)
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [isActive, setIsActive] = useState(initial.isActive)
  const [passScore, setPassScore] = useState(initial.passScore)
  const [useCriteriaScale, setUseCriteriaScale] = useState(initial.useCriteriaScale)
  const draft = toDraft(initial.questions, initial.useCriteriaScale)
  const [mcq, setMcq] = useState<McqDraft[]>(draft.mcq)
  const [essay, setEssay] = useState<EssayDraft[]>(draft.essay)
  // Đề chấm theo điểm: điểm bài = tổng điểm các câu → ngưỡng đạt tính trên tổng điểm tối đa này.
  const maxPoints =
    essay.length * MAX_QUESTION_POINTS +
    mcq.reduce((sum, q) => sum + (Number.isFinite(q.points) ? Math.max(0, q.points) : 0), 0)

  const updateMcq = (index: number, patch: Partial<McqDraft>) => {
    setMcq((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)))
  }
  const updateMcqOption = (index: number, optionIndex: number, value: string) => {
    setMcq((prev) =>
      prev.map((q, i) =>
        i === index
          ? { ...q, options: q.options.map((o, oi) => (oi === optionIndex ? value : o)) }
          : q
      )
    )
  }
  const updateEssay = (index: number, patch: Partial<EssayDraft>) => {
    setEssay((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)))
  }

  const handleSubmit = () => {
    if (!title.trim()) {
      toast.error('Vui lòng nhập tên đề thi')
      return
    }
    if (mcq.length + essay.length === 0) {
      toast.error('Đề thi cần ít nhất 1 câu hỏi (trắc nghiệm hoặc tự luận)')
      return
    }
    const passMax = useCriteriaScale ? 100 : maxPoints
    if (!Number.isInteger(passScore) || passScore < 0 || passScore > passMax) {
      toast.error(
        useCriteriaScale
          ? 'Ngưỡng điểm đạt phải là số nguyên từ 0 đến 100'
          : `Ngưỡng điểm đạt phải là số nguyên từ 0 đến ${passMax} (tổng điểm tối đa của đề)`
      )
      return
    }
    // Ô câu hỏi còn lẫn "Gợi ý:" (dán xong bấm lưu ngay, chưa rời ô) → tách trước khi lưu
    const mcqToSave = mcq.map(absorbPastedHint)
    if (mcqToSave.some((q, i) => q !== mcq[i])) setMcq(mcqToSave)
    const essayToSave = essay.map(absorbPastedHint)
    if (essayToSave.some((q, i) => q !== essay[i])) setEssay(essayToSave)
    for (const [idx, q] of mcqToSave.entries()) {
      if (!q.question.trim()) {
        toast.error(`Câu trắc nghiệm ${idx + 1}: thiếu nội dung`)
        return
      }
      if (q.options.some((o) => !o.trim())) {
        toast.error(`Câu trắc nghiệm ${idx + 1}: thiếu đáp án`)
        return
      }
      if (
        !useCriteriaScale &&
        (!Number.isInteger(q.points) || q.points < 1 || q.points > MAX_QUESTION_POINTS)
      ) {
        toast.error(
          `Câu trắc nghiệm ${idx + 1}: điểm khi trả lời đúng phải là số nguyên từ 1 đến ${MAX_QUESTION_POINTS}`
        )
        return
      }
    }
    for (const [idx, q] of essayToSave.entries()) {
      if (!q.question.trim()) {
        toast.error(`Câu tự luận ${idx + 1}: thiếu nội dung`)
        return
      }
      const total = sumCriteriaWeights(q.criteriaWeights)
      if (useCriteriaScale && total !== 100) {
        toast.error(
          `Câu tự luận ${idx + 1}: tổng thang điểm 3 tiêu chí phải bằng 100% (hiện là ${total}%)`
        )
        return
      }
    }
    onSubmit({
      code: code.trim() || undefined,
      title: title.trim(),
      description: description.trim() || null,
      isActive,
      passScore,
      useCriteriaScale,
      questions: toQuestions(mcqToSave, essayToSave, useCriteriaScale),
    })
  }

  const [autoFocusKey, setAutoFocusKey] = useState<string | null>(null)
  const addMcq = () => {
    setAutoFocusKey(`mcq-${mcq.length}`)
    setMcq((prev) => [...prev, emptyMcq()])
  }
  const addEssay = () => {
    setAutoFocusKey(`essay-${essay.length}`)
    setEssay((prev) => [...prev, emptyEssay()])
  }

  const addButton = (onClick: () => void, label: string) => (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={cn('h-8 min-h-8 gap-1.5 rounded-lg px-3 text-xs', BRAND_BTN_OUTLINE)}
      onClick={onClick}
    >
      <Plus className="h-3.5 w-3.5" />
      {label}
    </Button>
  )

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
      title={initial.code ? `Chỉnh sửa đề ${initial.code}` : 'Thêm đề thi'}
      description="Đề có thể gồm trắc nghiệm, tự luận hoặc cả hai."
      icon={<FileText className="size-5" />}
      preventDismiss
      className="max-w-4xl"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">{mcq.length}</span> trắc
            nghiệm ·{' '}
            <span className="font-semibold tabular-nums text-foreground">{essay.length}</span> tự
            luận
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              className={cn('px-5', BRAND_BTN_SOLID)}
              onClick={handleSubmit}
              disabled={isSaving}
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isSaving ? 'Đang lưu...' : 'Lưu đề thi'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        <FormSection title="Thông tin đề">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
            <Field label="Tên đề thi" htmlFor="paper-title" required>
              <Input
                id="paper-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Đề thi Editor tháng 7"
                className="h-10 rounded-xl text-sm"
              />
            </Field>
            <Field label="Mã đề" htmlFor="paper-code" hint="Trống = tự sinh">
              <Input
                id="paper-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: DE_01"
                className={cn('h-10 rounded-xl text-sm', code && 'font-mono')}
              />
            </Field>
          </div>
          <Field label="Mô tả" htmlFor="paper-description" hint="Học viên thấy ở đầu bài thi">
            <Textarea
              id="paper-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Hướng dẫn làm bài: số câu, thời gian, lưu ý cho học viên..."
              className="min-h-[72px] rounded-xl text-sm"
            />
          </Field>
          <label
            htmlFor="paper-criteria-scale"
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
              useCriteriaScale ? 'border-button/40 bg-button/5' : 'border-border hover:bg-muted/40'
            )}
          >
            <Checkbox
              id="paper-criteria-scale"
              checked={useCriteriaScale}
              onCheckedChange={(v) => setUseCriteriaScale(v === true)}
              className="mt-0.5 border-button focus-visible:ring-button/35 data-[state=checked]:bg-button data-[state=checked]:text-white"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">
                Chấm theo thang tiêu chí
              </span>
              <span className="block text-xs leading-relaxed text-muted-foreground">
                {useCriteriaScale
                  ? 'Câu tự luận chấm theo % của 3 tiêu chí (Đúng lý thuyết, Ví dụ thực tế, Trình bày); điểm bài tính theo %.'
                  : `Đang tắt — đề thông thường: mỗi câu tối đa ${MAX_QUESTION_POINTS} điểm và có nhận xét riêng, câu trắc nghiệm đúng được điểm của câu; điểm bài = tổng điểm các câu.`}
              </span>
            </span>
          </label>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* key theo chế độ: đổi chế độ thì ô nhập hiển thị lại theo đơn vị mới (% ↔ điểm) */}
            <PassScoreField
              key={String(useCriteriaScale)}
              value={passScore}
              onChange={setPassScore}
              useCriteriaScale={useCriteriaScale}
              maxPoints={maxPoints}
            />
            <label
              htmlFor="paper-active"
              className={cn(
                'flex cursor-pointer items-start gap-3 self-start rounded-xl border p-3 transition-colors md:mt-5',
                isActive ? 'border-button/40 bg-button/5' : 'border-border hover:bg-muted/40'
              )}
            >
              <Checkbox
                id="paper-active"
                checked={isActive}
                onCheckedChange={(v) => setIsActive(v === true)}
                className="mt-0.5 border-button focus-visible:ring-button/35 data-[state=checked]:bg-button data-[state=checked]:text-white"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">Kích hoạt đề</span>
                <span className="block text-xs text-muted-foreground">
                  Chỉ đề đang kích hoạt mới chọn được khi tạo lịch thi.
                </span>
              </span>
            </label>
          </div>
        </FormSection>

        <FormSection
          title={`Câu trắc nghiệm (${mcq.length})`}
          description={
            useCriteriaScale
              ? 'Bấm chữ cái A–D để đánh dấu đáp án đúng. Mỗi câu có thể thêm gợi ý.'
              : `Bấm chữ cái A–D để đánh dấu đáp án đúng; trả lời đúng được điểm của câu (tối đa ${MAX_QUESTION_POINTS}). Mỗi câu có thể thêm gợi ý.`
          }
          action={addButton(addMcq, 'Thêm câu')}
        >
          {mcq.length === 0 ? (
            <EmptyQuestions text="Chưa có câu trắc nghiệm — có thể bỏ trống nếu đề chỉ gồm tự luận." />
          ) : (
            <ol className="space-y-3">
              {mcq.map((q, idx) => (
                <li key={idx} className="rounded-xl border border-border/80 bg-muted/20 p-4">
                  <QuestionHeader
                    index={idx}
                    label="trắc nghiệm"
                    onRemove={() => setMcq((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <AutoResizeTextarea
                      value={q.question}
                      onChange={(e) => updateMcq(idx, { question: e.target.value })}
                      onBlur={() =>
                        setMcq((prev) => prev.map((x, i) => (i === idx ? absorbPastedHint(x) : x)))
                      }
                      placeholder="Nội dung câu hỏi"
                      aria-label={`Nội dung câu trắc nghiệm ${idx + 1}`}
                      autoFocus={autoFocusKey === `mcq-${idx}`}
                      className="min-h-[52px] rounded-xl bg-card text-sm leading-relaxed"
                    />
                    {/* Trắc nghiệm ít khi cần gợi ý → thu gọn thành nút, bấm mới mở ô */}
                    <QuestionHintField
                      id={`mcq-${idx}-hint`}
                      value={q.hint}
                      onChange={(hint) => updateMcq(idx, { hint })}
                      placeholder="VD: Nhớ lại nguyên tắc giữ chân người xem ở 3 giây đầu."
                      collapsible
                    />
                  </QuestionHeader>
                  <div
                    className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:pl-9"
                    role="radiogroup"
                    aria-label={`Đáp án đúng của câu ${idx + 1}`}
                  >
                    {q.options.map((opt, oi) => {
                      const correct = q.correctIndex === oi
                      const letter = String.fromCharCode(65 + oi)
                      return (
                        <div
                          key={oi}
                          className={cn(
                            'flex items-center gap-1 rounded-xl border bg-card p-1 transition-colors',
                            correct ? 'border-button ring-1 ring-button/20' : 'border-border'
                          )}
                        >
                          <label
                            className={cn(
                              'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-xs font-bold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-button/35',
                              correct
                                ? 'bg-button text-white'
                                : 'bg-muted text-muted-foreground hover:bg-button/10 hover:text-button'
                            )}
                            title={correct ? 'Đáp án đúng' : 'Đánh dấu là đáp án đúng'}
                          >
                            <input
                              type="radio"
                              name={`mcq-${idx}-correct`}
                              checked={correct}
                              onChange={() => updateMcq(idx, { correctIndex: oi })}
                              aria-label={`Đáp án ${letter} đúng`}
                              className="sr-only"
                            />
                            {letter}
                          </label>
                          <Input
                            value={opt}
                            onChange={(e) => updateMcqOption(idx, oi, e.target.value)}
                            placeholder={`Đáp án ${letter}`}
                            aria-label={`Câu ${idx + 1}, đáp án ${letter}`}
                            className="h-8 border-0 bg-transparent px-2 text-sm shadow-none focus-visible:ring-0"
                          />
                        </div>
                      )
                    })}
                  </div>
                  {!useCriteriaScale && (
                    <div className="mt-3 flex items-center gap-2 sm:pl-9">
                      <label
                        htmlFor={`mcq-${idx}-points`}
                        className="text-xs font-semibold text-muted-foreground"
                      >
                        Điểm khi trả lời đúng
                      </label>
                      <div className="relative w-24">
                        <Input
                          id={`mcq-${idx}-points`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={MAX_QUESTION_POINTS}
                          value={q.points}
                          onChange={(e) => updateMcq(idx, { points: Number(e.target.value) || 0 })}
                          className={cn(
                            'h-8 rounded-lg bg-card pr-10 text-sm font-semibold tabular-nums',
                            NO_SPINNER
                          )}
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                          / {MAX_QUESTION_POINTS}
                        </span>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </FormSection>

        <FormSection
          title={`Câu tự luận (${essay.length})`}
          description={
            useCriteriaScale
              ? 'Mỗi câu có ô Gợi ý (không bắt buộc). Giáo viên chấm theo % của 3 tiêu chí; tổng phải bằng 100%.'
              : `Mỗi câu có ô Gợi ý (không bắt buộc). Giáo viên chấm từ 0 đến ${MAX_QUESTION_POINTS} điểm và nhận xét từng câu.`
          }
          action={addButton(addEssay, 'Thêm câu')}
        >
          {essay.length === 0 ? (
            <EmptyQuestions text="Chưa có câu tự luận — có thể bỏ trống nếu đề chỉ gồm trắc nghiệm." />
          ) : (
            <ol className="space-y-3">
              {essay.map((q, idx) => (
                <li key={idx} className="rounded-xl border border-border/80 bg-muted/20 p-4">
                  <QuestionHeader
                    index={idx}
                    label="tự luận"
                    onRemove={() => setEssay((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <AutoResizeTextarea
                      value={q.question}
                      onChange={(e) => updateEssay(idx, { question: e.target.value })}
                      onBlur={() =>
                        setEssay((prev) =>
                          prev.map((x, i) => (i === idx ? absorbPastedHint(x) : x))
                        )
                      }
                      placeholder="Nội dung câu hỏi tự luận"
                      aria-label={`Nội dung câu tự luận ${idx + 1}`}
                      autoFocus={autoFocusKey === `essay-${idx}`}
                      className="min-h-[72px] rounded-xl bg-card text-sm leading-relaxed"
                    />
                    <QuestionHintField
                      id={`essay-${idx}-hint`}
                      value={q.hint}
                      onChange={(hint) => updateEssay(idx, { hint })}
                      placeholder={
                        'VD: Sản phẩm nào, vì sao anh/chị muốn tìm hiểu kỹ hơn.\nAnh/chị đã tự làm gì để hiểu sản phẩm.'
                      }
                    />
                  </QuestionHeader>
                  <div className="mt-3 sm:pl-9">
                    {useCriteriaScale ? (
                      <CriteriaWeightsField
                        value={q.criteriaWeights}
                        onChange={(criteriaWeights) => updateEssay(idx, { criteriaWeights })}
                        showDescriptions
                        idPrefix={`essay-${idx}`}
                      />
                    ) : (
                      <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                        Giáo viên chấm câu này từ 0 đến {MAX_QUESTION_POINTS} điểm và ghi nhận xét
                        riêng.
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </FormSection>
      </div>
    </FormDialog>
  )
}

/**
 * Ngưỡng đạt so trực tiếp với total_score: thang tiêu chí là % (0–100); đề chấm theo điểm là
 * tổng điểm tối thiểu (0 – tổng điểm tối đa của đề). Luôn là số nguyên.
 */
function PassScoreField({
  value,
  onChange,
  useCriteriaScale,
  maxPoints,
}: {
  value: number
  onChange: (value: number) => void
  useCriteriaScale: boolean
  maxPoints: number
}) {
  const toText = (v: number) => String(v)
  const [text, setText] = useState(() => toText(value))

  return (
    <Field label="Ngưỡng điểm đạt" htmlFor="paper-pass-score">
      <div className="relative w-36">
        <Input
          id="paper-pass-score"
          inputMode="numeric"
          value={text}
          onChange={(e) => {
            const next = e.target.value
            setText(next)
            const n = Number(next.trim().replace(',', '.'))
            if (next.trim() === '' || !Number.isFinite(n)) return
            onChange(Math.round(n))
          }}
          onBlur={() => setText(toText(value))}
          className="h-10 rounded-xl pr-14 text-sm font-semibold tabular-nums"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
          {useCriteriaScale ? '%' : `/ ${formatPoints(maxPoints)}`}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        {useCriteriaScale
          ? 'Chấm xong đạt từ ngưỡng này sẽ tự được đánh giá "Đạt".'
          : `Tổng điểm các câu (tối đa ${formatPoints(maxPoints)}) đạt từ ngưỡng này sẽ tự được đánh giá "Đạt".`}
      </p>
    </Field>
  )
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-xs font-semibold text-muted-foreground">
          {label}
          {required ? <span className="text-danger"> *</span> : null}
        </label>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </div>
  )
}

function QuestionHeader({
  index,
  label,
  onRemove,
  children,
}: {
  index: number
  label: string
  onRemove: () => void
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-2.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-card text-xs font-bold tabular-nums text-foreground ring-1 ring-border">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="mt-1 size-8 min-h-8 shrink-0 rounded-lg text-muted-foreground hover:bg-danger-muted hover:text-danger"
        onClick={onRemove}
        aria-label={`Xóa câu ${label} ${index + 1}`}
        title="Xóa câu"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}

/**
 * Ô "Gợi ý" của một câu hỏi — mỗi dòng một ý, khi lưu ghép vào stem
 * (composeQuestionStem) và trang làm bài hiển thị thành khối Gợi ý riêng.
 * `collapsible`: khi chưa có gợi ý thì chỉ hiện nút "Thêm gợi ý".
 */
function QuestionHintField({
  id,
  value,
  onChange,
  placeholder,
  collapsible = false,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  collapsible?: boolean
}) {
  const [expanded, setExpanded] = useState(false)

  if (collapsible && !expanded && !value.trim()) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="mt-1.5 inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/35"
      >
        <Lightbulb className="size-3.5 text-amber-500" aria-hidden="true" />
        Thêm gợi ý
      </button>
    )
  }

  return (
    <div className="mt-2 rounded-xl bg-muted/60 p-3">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <label
          htmlFor={id}
          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          <Lightbulb className="size-3.5 text-amber-500" aria-hidden="true" />
          Gợi ý
        </label>
        <span className="text-xs text-muted-foreground">
          Không bắt buộc · mỗi dòng một ý, học viên thấy dạng gạch đầu dòng
        </span>
      </div>
      <AutoResizeTextarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={collapsible && expanded}
        className="min-h-16 rounded-lg bg-card text-sm leading-relaxed"
      />
    </div>
  )
}

function EmptyQuestions({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
      {text}
    </p>
  )
}

export function ExamPapersManagementScreen() {
  const { data: papers = [], isLoading, isError, error, refetch, isFetching } = useExamPapers()
  const createPaper = useCreateExamPaper()
  const updatePaper = useUpdateExamPaper()
  const deletePaper = useDeleteExamPaper()

  const [isCreating, setIsCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingDetail, setEditingDetail] = useState<{
    code: string
    title: string
    description: string
    isActive: boolean
    passScore: number
    useCriteriaScale: boolean
    questions: ExamPaperQuestionInput[]
  } | null>(null)

  const startEdit = async (id: string) => {
    try {
      const detail = await examPapersApi.getById(id)
      setEditingDetail({
        code: detail.code,
        title: detail.title,
        description: detail.description ?? '',
        isActive: detail.isActive,
        passScore: detail.passScore,
        useCriteriaScale: detail.useCriteriaScale,
        questions: detail.questions,
      })
      setEditingId(id)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <ManagerScreenLayout hideHubNav hideToolbar>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-foreground">Quản lý đề thi</h1>
          <p className="mt-0.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Tạo, sửa, xóa các đề thi — trắc nghiệm, tự luận hoặc kết hợp cả hai — dùng cho lịch thi.
            Khi lịch thi gán nhiều đề, mỗi thành viên sẽ được gán ngẫu nhiên 1 đề khi tham gia thi.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ExamManagementTabs active="/manager/exam-papers" className="mb-0" />
          <Button
            type="button"
            className={cn('h-10 gap-2 rounded-lg px-4 text-sm font-semibold', BRAND_BTN_SOLID)}
            onClick={() => setIsCreating(true)}
          >
            <Plus className="h-4 w-4" />
            Thêm đề thi
          </Button>
        </div>
      </div>
      <div className="mb-8 flex flex-col gap-6">
        {isError ? (
          <ErrorState
            title="Không tải được danh sách đề thi"
            description={getApiErrorMessage(error)}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : isLoading ? (
          <SkeletonSubmissionCardList count={3} />
        ) : papers.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title="Chưa có đề thi nào"
            description="Tạo đề thi đầu tiên để dùng khi thiết lập lịch thi."
            action={
              <Button
                type="button"
                className={cn('gap-2', BRAND_BTN_SOLID)}
                onClick={() => setIsCreating(true)}
              >
                <Plus className="h-4 w-4" />
                Thêm đề thi
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {papers.map((p) => (
              <Card
                key={p.id}
                className="rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:shadow-md"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('text-xs font-bold tracking-wider', BRAND_TEXT)}>
                      {p.code}
                    </span>
                    <Badge
                      variant={p.isActive ? 'success' : 'muted'}
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    >
                      {p.isActive ? 'Đang dùng' : 'Đã tắt'}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className={cn(
                        'h-7 w-7 rounded-md text-muted-foreground hover:bg-[#006C49]/10',
                        BRAND_TEXT
                      )}
                      onClick={() => void startEdit(p.id)}
                      title="Sửa đề"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() =>
                        updatePaper.mutate({ id: p.id, input: { isActive: !p.isActive } })
                      }
                      title={p.isActive ? 'Tắt kích hoạt' : 'Kích hoạt'}
                    >
                      {p.isActive ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 rounded-md text-muted-foreground hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                          title="Xóa đề"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Xóa đề thi {p.code}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {p.submissionCount > 0
                              ? `Đề này đã có ${p.submissionCount} bài thi — không thể xóa, hãy tắt kích hoạt thay vì xóa.`
                              : 'Hành động này không thể hoàn tác.'}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Hủy</AlertDialogCancel>
                          <AlertDialogAction
                            disabled={p.submissionCount > 0}
                            onClick={() => deletePaper.mutate(p.id)}
                          >
                            Xóa
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
                <h3 className="mb-1 truncate text-sm font-bold text-foreground">{p.title}</h3>
                {p.description ? (
                  <p className="mb-4 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                ) : (
                  <div className="mb-4" />
                )}
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span>{p.mcqCount} trắc nghiệm</span>
                  <span className="text-border">•</span>
                  <span>{p.essayCount} tự luận</span>
                  <span className="text-border">•</span>
                  <span>{p.submissionCount} bài đã nộp</span>
                  <span className="text-border">•</span>
                  <span>{p.useCriteriaScale ? 'Chấm theo thang tiêu chí' : 'Chấm điểm /10'}</span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {isCreating ? (
        <PaperBuilderForm
          initial={{
            code: '',
            title: '',
            description: '',
            isActive: true,
            passScore: 80,
            useCriteriaScale: true,
            questions: [],
          }}
          isSaving={createPaper.isPending}
          onCancel={() => setIsCreating(false)}
          onSubmit={(input) => createPaper.mutate(input, { onSuccess: () => setIsCreating(false) })}
        />
      ) : null}

      {editingId && editingDetail ? (
        <PaperBuilderForm
          initial={editingDetail}
          isSaving={updatePaper.isPending}
          onCancel={() => {
            setEditingId(null)
            setEditingDetail(null)
          }}
          onSubmit={(input) =>
            updatePaper.mutate(
              { id: editingId, input },
              {
                onSuccess: () => {
                  setEditingId(null)
                  setEditingDetail(null)
                },
              }
            )
          }
        />
      ) : null}
    </ManagerScreenLayout>
  )
}
