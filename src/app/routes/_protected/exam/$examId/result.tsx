import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { RadioGroupController } from '@/components/ui/form-controllers'
import { Textarea } from '@/components/ui/textarea'
import { ExamHistory } from '@/features/exam/components/ExamHistory'
import { ClassifyResultContainer } from '@/features/exam/components/ClassifyResult'
import {
  useExamResults,
  useSubmitExam,
  useSubmission,
  useMySubmissions,
  useScheduleDetail,
  useStartExam,
  useMyExamPaper,
  useSubmissionFeedback,
  useSubmitExamFeedback,
} from '@/features/exam/hooks'
import { useMyEnrolledClass } from '@/features/learning-path/hooks'
import { useAuthStore } from '@/stores/auth.store'
import { formatDurationVi } from '@/lib/examScheduleTime'
import { QuestionStem } from '@/features/exam-papers/components/QuestionStem'
import { formatTotalScore, paperMaxPoints } from '@/features/exam-papers/scoring'
import { countCorrectAnswers, isSystemGraded } from '@/features/exam/autoGradedResult'
import { formatWindowPoint } from '@/features/teacher/components/SubmissionWindowFields'
import { dateIsoInVietnam, timeHmInVietnam } from '@/features/teacher/submissionDeadline'

/** Bank JSON cũ cấp lớp không đặt thời lượng → 60 phút (khớp BE). */
const DEFAULT_DURATION_MINUTES = 60

export const Route = createFileRoute('/_protected/exam/$examId/result')({
  component: ExamResultPage,
  validateSearch: (search: Record<string, unknown>) => ({
    scheduleId: (search.scheduleId as string) || undefined,
  }),
})

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
}

// `points`: điểm tối đa của câu — chỉ có khi đề chấm theo điểm (tắt thang tiêu chí)
type ExamQuestion = { id: string; stem: string; options: string[]; points?: number }
type QuestionBank = {
  title: string
  /** Mô tả đề thi — hiện ở đầu bài cho học viên. */
  description?: string | null
  duration?: number
  /** false = đề chấm theo điểm (điểm bài = tổng các câu); undefined = bank JSON cũ, chấm theo %. */
  useCriteriaScale?: boolean
  /** Tổng điểm tối đa của đề chấm theo điểm. */
  maxPoints?: number
  questions: ExamQuestion[]
}
type ApiErrorShape = { response?: { data?: { message?: string } } }

const isValidBank = (b: unknown): b is QuestionBank =>
  Array.isArray((b as { questions?: unknown[] } | null)?.questions)

function formatVnPoint(ms: number): string {
  const iso = new Date(ms).toISOString()
  return formatWindowPoint(dateIsoInVietnam(iso), timeHmInVietnam(iso))
}

/**
 * Màn trước khi làm bài: khung vào thi + thời gian làm bài. Đồng hồ chỉ bắt đầu khi học viên bấm
 * "Bắt đầu làm bài" (tạo lượt làm bài ở BE) và không dừng lại kể cả khi thoát trang.
 */
function ExamStartCard({
  title,
  durationMinutes,
  opensAtMs,
  closesAtMs,
  nowMs,
  isStarting,
  onStart,
}: {
  title: string
  durationMinutes: number | null
  opensAtMs: number | null
  closesAtMs: number | null
  nowMs: number
  isStarting: boolean
  onStart: () => void
}) {
  const entry =
    opensAtMs != null && nowMs < opensAtMs
      ? 'not_open'
      : closesAtMs != null && nowMs >= closesAtMs
        ? 'closed'
        : 'open'
  const rows = [
    durationMinutes
      ? { label: 'Thời gian làm bài', value: formatDurationVi(durationMinutes) }
      : null,
    opensAtMs != null ? { label: 'Mở vào thi', value: formatVnPoint(opensAtMs) } : null,
    closesAtMs != null ? { label: 'Đóng vào thi', value: formatVnPoint(closesAtMs) } : null,
  ].filter((r): r is { label: string; value: string } => r !== null)

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-bold leading-snug text-foreground">{title}</h2>
      {rows.length > 0 ? (
        <dl className="mt-4 divide-y divide-border rounded-xl border border-border">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-sm text-muted-foreground">{r.label}</dt>
              <dd className="text-right text-sm font-semibold tabular-nums text-foreground">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {entry === 'open' ? (
        <>
          {durationMinutes ? (
            <p className="mt-4 rounded-xl border border-warning/30 bg-warning-muted/60 px-4 py-3 text-sm text-foreground">
              Đồng hồ bắt đầu chạy ngay khi bạn bấm{' '}
              <span className="font-semibold">Bắt đầu làm bài</span> và không dừng lại kể cả khi
              thoát trang. Hết {formatDurationVi(durationMinutes)}, bài làm được nộp tự động.
            </p>
          ) : null}
          <Button
            type="button"
            className="mt-4 w-full font-bold"
            onClick={onStart}
            disabled={isStarting}
          >
            {isStarting ? 'Đang mở đề thi...' : 'Bắt đầu làm bài'}
          </Button>
        </>
      ) : (
        <p className="mt-4 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm font-medium text-foreground">
          {entry === 'not_open' && opensAtMs != null
            ? `Chưa đến giờ vào thi — mở lúc ${formatVnPoint(opensAtMs)}.`
            : 'Đã hết thời gian vào thi.'}
        </p>
      )}
    </div>
  )
}

const ExamQuestionCard = memo(function ExamQuestionCard({
  q,
  idx,
  answer,
  submitted,
  onAnswerChange,
}: {
  q: ExamQuestion
  idx: number
  answer: string
  submitted: boolean
  onAnswerChange: (questionId: string, value: string) => void
}) {
  // Local state for text answers to prevent cursor jumping
  const [localText, setLocalText] = useState(answer)
  const isText = q.options.length === 0

  const optionForm = useForm<{ choice: string }>({ defaultValues: { choice: answer } })
  const selectedChoice = useWatch({ control: optionForm.control, name: 'choice' }) ?? ''

  // Sync local text when answer prop changes (e.g. initial load or reset)
  useEffect(() => {
    if (isText) {
      setLocalText(answer)
    } else {
      optionForm.setValue('choice', answer, { shouldDirty: false, shouldTouch: false })
    }
  }, [answer, isText, optionForm])

  // Sync choice change for RadioGroup
  useEffect(() => {
    if (isText) return
    if (selectedChoice === answer) return
    onAnswerChange(q.id, selectedChoice)
  }, [selectedChoice, answer, onAnswerChange, q.id, isText])

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <QuestionStem stem={q.stem} index={idx} points={q.points} />
      {q.options.length > 0 ? (
        <Form {...optionForm}>
          <RadioGroupController
            control={optionForm.control}
            name="choice"
            label="Đáp án"
            labelClassName="sr-only"
            className="mt-3 space-y-0"
            radioGroupClassName="space-y-2"
            disabled={submitted}
            options={q.options.map((opt, oi) => ({
              value: opt,
              optionClassName: 'flex items-center gap-2 border-0 bg-transparent p-0',
              label: (
                <span>
                  {String.fromCharCode(65 + oi)}. {opt}
                </span>
              ),
            }))}
          />
        </Form>
      ) : (
        <Textarea
          value={localText}
          onChange={(e) => {
            const val = e.target.value
            setLocalText(val)
            onAnswerChange(q.id, val)
          }}
          disabled={submitted}
          placeholder="Nhập câu trả lời của bạn..."
          className="mt-3 min-h-[92px] w-full rounded-lg text-sm focus-visible:border-primary focus-visible:ring-primary/20"
        />
      )}
    </div>
  )
})

const ExamFeedbackCard = memo(function ExamFeedbackCard({
  submissionId,
}: {
  submissionId: string
}) {
  const { data: feedback, isLoading } = useSubmissionFeedback(submissionId)
  const submitFeedback = useSubmitExamFeedback()
  const [content, setContent] = useState('')

  if (isLoading) return null

  if (feedback) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <p className="text-sm font-semibold text-foreground">Feedback của bạn</p>
        <p className="mt-1 text-sm text-muted-foreground">{feedback.content}</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-sm font-semibold text-foreground">Gửi feedback về kỳ thi</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Chia sẻ cảm nhận về đề thi, cách chấm, hoặc góp ý cho giáo viên chấm bài.
      </p>
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Nhập feedback của bạn..."
        className="mt-3 min-h-[80px] text-sm"
      />
      <Button
        type="button"
        size="sm"
        className="mt-2"
        disabled={!content.trim() || submitFeedback.isPending}
        onClick={() => submitFeedback.mutate({ submissionId, content: content.trim() })}
      >
        {submitFeedback.isPending ? 'Đang gửi...' : 'Gửi feedback'}
      </Button>
    </div>
  )
})

function ExamResultPage() {
  const { scheduleId } = Route.useSearch()
  const { examId } = Route.useParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const userId = user?.id || 'unknown'
  const { data, isLoading } = useExamResults(examId)
  const { data: submissionData } = useSubmission(examId)
  const { data: mySubmissions, isLoading: isSubsLoading } = useMySubmissions()
  const { data: myClassData, isLoading: isClassLoading } = useMyEnrolledClass()
  const { data: scheduleDetail, isLoading: isScheduleLoading } = useScheduleDetail(scheduleId || '')
  const {
    data: myPaperData,
    isLoading: isPaperLoading,
    isFetching: isPaperFetching,
  } = useMyExamPaper(scheduleId || '')
  const allLoading =
    isLoading || isSubsLoading || isClassLoading || isScheduleLoading || isPaperLoading

  // Đề thi được gán ngẫu nhiên qua lịch thi (lớp Editor) — ưu tiên trước bank JSON cũ.
  // options: [] cho câu tự luận → tái dùng nguyên UI Textarea đã có bên dưới.
  const paperBank = useMemo((): QuestionBank | null => {
    const paper = myPaperData?.paper
    if (!paper) return null
    const pointsMode = paper.useCriteriaScale === false
    return {
      title: paper.title,
      description: paper.description,
      useCriteriaScale: paper.useCriteriaScale ?? true,
      ...(pointsMode ? { maxPoints: paperMaxPoints(paper.questions) } : {}),
      questions: paper.questions.map((q) => ({
        id: q.id,
        stem: q.stem,
        options: q.type === 'essay' ? [] : (q.options ?? []),
        ...(pointsMode ? { points: q.points } : {}),
      })),
    }
  }, [myPaperData])
  // Đề toàn trắc nghiệm → BE chấm xong ngay khi nộp, màn này hiện điểm luôn.
  const paperAllMcq =
    !!myPaperData?.paper?.questions.length &&
    myPaperData.paper.questions.every((q) => q.type === 'mcq')
  const { mutateAsync: submitExamApi, isPending: isSubmitting } = useSubmitExam()
  const { mutate: startExamApi, isPending: isStarting } = useStartExam()
  const employeeId = '00000000-0000-4000-8000-000000000001'
  const [questionBank, setQuestionBank] = useState<QuestionBank | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [timeExpired, setTimeExpired] = useState(false)
  const answersRef = useRef<Record<string, string>>({})
  const autoSubmittedRef = useRef(false)
  // Bài vừa nộp (phản hồi POST /exams/submit) — có điểm ngay nếu đề toàn trắc nghiệm, không phải
  // chờ tải lại danh sách bài nộp.
  const [submitResult, setSubmitResult] = useState<Awaited<
    ReturnType<typeof submitExamApi>
  > | null>(null)
  const resultTopRef = useRef<HTMLDivElement>(null)
  const scrollToResultRef = useRef(false)

  const myClassId = myClassData?.enrolledClass?.id

  const activeSubmission = useMemo(() => {
    if (!mySubmissions) return null
    return mySubmissions.find(
      (s) =>
        (scheduleId && s.scheduleId === scheduleId) ||
        (!scheduleId && (s.classId === examId || s.id === examId))
    )
  }, [mySubmissions, scheduleId, examId])

  // Bank JSON cũ cấp lớp (thi theo lớp, không qua lịch thi).
  const legacyClassBank =
    !scheduleId &&
    myClassData?.enrolledClass?.id === examId &&
    isValidBank(myClassData.enrolledClass.examQuestions)
      ? (myClassData.enrolledClass.examQuestions as QuestionBank)
      : null

  // Thời gian làm bài mỗi lượt (BE tính) — đợt nộp bài phản tư không tính giờ.
  const durationMinutes: number | null = scheduleId
    ? scheduleDetail?.isTimed === false
      ? null
      : (scheduleDetail?.durationMinutes ?? DEFAULT_DURATION_MINUTES)
    : (legacyClassBank?.duration ?? DEFAULT_DURATION_MINUTES)
  const opensAtMs = scheduleDetail?.opensAt ? Date.parse(scheduleDetail.opensAt) : null
  const closesAtMs = scheduleDetail?.closesAt ? Date.parse(scheduleDetail.closesAt) : null

  const hasApiResult = !!data?.some((r) => r.employeeId === userId)
  const isAttemptStarted = activeSubmission?.status === 'started'
  const isAlreadySubmitted =
    submitted || hasApiResult || (!!activeSubmission && activeSubmission.status !== 'started')
  // Hạn của lượt làm bài = lúc bắt đầu (submission tạo ở BE) + thời gian làm bài — tải lại trang
  // hay vào lại sau vẫn tính tiếp, không reset.
  const attemptDeadlineMs =
    isAttemptStarted && activeSubmission && durationMinutes != null
      ? Date.parse(activeSubmission.createdAt) + durationMinutes * 60_000
      : null

  // Giờ máy chủ = giờ máy + độ lệch đo lúc tải lịch thi; tick 1s khi đang làm bài.
  const clockOffsetMs = scheduleDetail?.clockOffsetMs ?? 0
  const [clientNowMs, setClientNowMs] = useState(() => Date.now())
  const isTicking = attemptDeadlineMs != null && !isAlreadySubmitted && !timeExpired
  useEffect(() => {
    const id = setInterval(() => setClientNowMs(Date.now()), isTicking ? 1000 : 15_000)
    return () => clearInterval(id)
  }, [isTicking])
  const nowMs = clientNowMs + clockOffsetMs
  const timeLeft =
    attemptDeadlineMs != null && !isAlreadySubmitted
      ? Math.max(0, Math.floor((attemptDeadlineMs - nowMs) / 1000))
      : null

  const handleStartExam = () => {
    startExamApi(
      { classId: !scheduleId ? examId : undefined, scheduleId },
      {
        onError: (err) =>
          toast.error(
            (err as ApiErrorShape)?.response?.data?.message || 'Không bắt đầu được bài thi'
          ),
      }
    )
  }

  // 1. Chặn logic khởi tạo nếu đang tải dữ liệu — phải đợi TẤT CẢ sources
  useEffect(() => {
    if (allLoading) return

    try {
      // scheduleDetail.examQuestions đôi khi chỉ là metadata chấm điểm
      // ({duration, criteriaWeights}) cho lịch dùng ExamPaper, không phải bộ câu hỏi —
      // chỉ chấp nhận làm bank (isValidBank) khi có mảng questions thật sự.
      const submissionKey = `member_exam_submission_v1:${userId}:${examId}${scheduleId ? `:${scheduleId}` : ''}`
      const existingSubmission = localStorage.getItem(submissionKey)

      // Check if already submitted via API results or my submissions list
      const isActuallySubmitted = activeSubmission && activeSubmission.status !== 'started'

      if (hasApiResult || isActuallySubmitted || (existingSubmission && isActuallySubmitted)) {
        setSubmitted(true)

        const sub = activeSubmission

        // Load answers from the best source
        if (existingSubmission) {
          try {
            const parsed = JSON.parse(existingSubmission)
            setAnswers(parsed.answers || {})
          } catch {}
        } else {
          if (sub?.answers) setAnswers(sub.answers as Record<string, string>)
        }

        // Load bank robustly
        let foundBank = paperBank
        if (!foundBank && sub) {
          // Priority 1: From submission data
          const candidate = sub.schedule?.examQuestions || sub.learningClass?.examQuestions
          if (isValidBank(candidate)) foundBank = candidate as typeof paperBank
        }
        if (!foundBank) {
          // Priority 2: From schedule detail
          if (scheduleId && isValidBank(scheduleDetail?.examQuestions)) {
            foundBank = scheduleDetail.examQuestions as typeof paperBank
          }
          // Fallback to class questions
          if (
            !foundBank &&
            !scheduleId &&
            myClassData?.enrolledClass?.id === examId &&
            isValidBank(myClassData.enrolledClass.examQuestions)
          ) {
            foundBank = myClassData.enrolledClass.examQuestions as typeof paperBank
          }
        }

        if (foundBank) {
          setQuestionBank(foundBank)
        }
        return
      }

      // Chưa bắt đầu → màn "Bắt đầu làm bài"; chỉ nạp đề khi đã có lượt làm bài (start-exam
      // tạo submission và gán đề ngẫu nhiên — lớp Editor).
      if (!activeSubmission) return

      let bank = paperBank
      if (!bank && scheduleId && isValidBank(scheduleDetail?.examQuestions)) {
        bank = scheduleDetail.examQuestions as typeof paperBank
      } else if (
        !bank &&
        !scheduleId &&
        myClassData?.enrolledClass?.id === examId &&
        isValidBank(myClassData.enrolledClass.examQuestions)
      ) {
        bank = myClassData.enrolledClass.examQuestions as typeof paperBank
      }

      if (bank) {
        setQuestionBank(bank)

        let initialAnswers: Record<string, string> = {}
        const draftKey = `exam_draft_v1:${userId}:${examId}${scheduleId ? `:${scheduleId}` : ''}`
        const draftRaw = localStorage.getItem(draftKey)
        if (draftRaw) {
          try {
            initialAnswers = JSON.parse(draftRaw)
          } catch {}
        } else {
          for (const q of bank.questions) initialAnswers[q.id] = ''
        }
        setAnswers(initialAnswers)
      }
    } catch (err) {
      console.error('[TakeExam] Init error:', err)
    }
  }, [
    allLoading,
    userId,
    examId,
    scheduleId,
    hasApiResult,
    myClassData,
    scheduleDetail,
    activeSubmission,
    paperBank,
  ])

  // Luôn giữ answersRef đồng bộ với state mới nhất
  useEffect(() => {
    answersRef.current = answers
    if (Object.keys(answers).length > 0 && !submitted) {
      localStorage.setItem(
        `exam_draft_v1:${userId}:${examId}${scheduleId ? `:${scheduleId}` : ''}`,
        JSON.stringify(answers)
      )
    }
  }, [answers, submitted, examId, scheduleId, userId])

  const unansweredCount = useMemo(() => {
    if (!questionBank?.questions) return 0
    return questionBank.questions.filter((q) => !answers[q.id]?.trim()).length
  }, [questionBank, answers])

  const handleAnswerChange = useCallback((questionId: string, value: string) => {
    setAnswers((prev) => {
      if (prev[questionId] === value) return prev
      return {
        ...prev,
        [questionId]: value,
      }
    })
  }, [])

  const submitAction = async (isAuto = false) => {
    if (!questionBank) return
    if (!isAuto && unansweredCount > 0) {
      toast.error(`Bạn còn ${unansweredCount} câu chưa trả lời`)
      return
    }

    // Lấy đáp án mới nhất từ ref (tránh stale closure)
    let finalAnswers = answersRef.current
    if (Object.keys(finalAnswers).length === 0) {
      // Fallback: đọc từ localStorage draft
      const draftKey = `exam_draft_v1:${userId}:${examId}${scheduleId ? `:${scheduleId}` : ''}`
      const draftRaw = localStorage.getItem(draftKey)
      if (draftRaw) {
        try {
          finalAnswers = JSON.parse(draftRaw)
        } catch {}
      }
    }

    // Call backend API
    try {
      const saved = await submitExamApi({
        classId: myClassId ?? undefined,
        scheduleId,
        answers: finalAnswers,
      })
      setSubmitResult(saved)
      scrollToResultRef.current = true

      // Also save locally just in case
      localStorage.removeItem(
        `exam_draft_v1:${userId}:${examId}${scheduleId ? `:${scheduleId}` : ''}`
      )
      localStorage.setItem(
        `member_exam_submission_v1:${userId}:${examId}${scheduleId ? `:${scheduleId}` : ''}`,
        JSON.stringify({
          userId,
          examId,
          scheduleId,
          classId: myClassId ?? null,
          answers: finalAnswers,
          submittedAt: new Date().toISOString(),
          autoSubmitted: isAuto,
        })
      )
      setSubmitted(true)
      const scoreText =
        saved?.status === 'done'
          ? ` Điểm: ${formatTotalScore(saved.totalScore, questionBank.useCriteriaScale, questionBank.maxPoints)}`
          : ''
      if (isAuto) {
        toast.warning(`Hết giờ! Bài thi đã được nộp tự động.${scoreText}`)
      } else {
        toast.success(`Nộp bài thành công.${scoreText}`)
      }
    } catch (err: unknown) {
      const maybeMessage = (err as ApiErrorShape)?.response?.data?.message
      toast.error(maybeMessage || 'Có lỗi xảy ra khi nộp bài')
    }
  }

  // Tự động nộp khi hết giờ của lượt — CHỈ nộp khi có bộ câu hỏi, tránh tạo bài nộp trắng.
  // Chạy lại khi đề tải xong muộn hơn lúc hết giờ (vào lại trang sau khi hết giờ).
  useEffect(() => {
    if (timeLeft !== 0 || submitted) return
    setTimeExpired(true)
    if (!questionBank || autoSubmittedRef.current) return
    // Thêm jitter (độ trễ ngẫu nhiên 0-5s) để tránh 200 người cùng nộp bài 1 lúc gây sập server
    const jitter = Math.floor(Math.random() * 5000)
    const timer = setTimeout(() => {
      if (autoSubmittedRef.current) return
      autoSubmittedRef.current = true
      void submitAction(true)
    }, jitter)
    return () => clearTimeout(timer)
  }, [timeLeft, questionBank, submitted]) // eslint-disable-line react-hooks/exhaustive-deps

  // Kết quả đã chấm: danh sách bài nộp (tải lại sau khi nộp) hoặc phản hồi lúc vừa nộp.
  const gradedSubmission =
    activeSubmission?.status === 'done'
      ? activeSubmission
      : submitResult?.status === 'done'
        ? submitResult
        : null
  const systemGraded = isSystemGraded(gradedSubmission, paperAllMcq)

  // Vừa nộp xong: đưa thông báo + kết quả (đầu trang) vào tầm nhìn — nút Nộp bài nằm cuối đề.
  useEffect(() => {
    if (!submitted || !scrollToResultRef.current) return
    scrollToResultRef.current = false
    resultTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [submitted])

  // Màu timer: đỏ nhấp nháy <= 5 phút, vàng <= 15 phút, xanh bình thường
  const timerColor =
    timeLeft !== null && timeLeft <= 300
      ? 'bg-red-500 text-white animate-pulse shadow-red-300'
      : timeLeft !== null && timeLeft <= 900
        ? 'bg-amber-400 text-amber-900 shadow-amber-200'
        : 'bg-primary/10 text-primary shadow-primary/20'

  if (questionBank) {
    return (
      <>
        {/* Header row: tiêu đề bên trái, đồng hồ bên phải — đối xứng */}
        <div className="flex items-center justify-between">
          <PageHeader
            title={submitted || timeExpired ? 'Bài làm của bạn' : 'Làm bài thi'}
            description={questionBank.title}
            onBack={() => navigate({ to: '/exam' })}
          />
          {timeLeft !== null && !submitted && !timeExpired && (
            <div
              className={`flex items-center gap-3 rounded-2xl px-5 py-3 shadow-lg ring-1 ring-black/5 backdrop-blur-sm transition-all duration-300 ${timerColor}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-7 w-7 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span className="flex flex-col leading-tight">
                <span className="font-mono text-2xl font-bold tracking-widest">
                  {formatTime(timeLeft)}
                </span>
                {attemptDeadlineMs != null ? (
                  <span className="text-xs font-medium opacity-80">
                    Nộp trước {timeHmInVietnam(new Date(attemptDeadlineMs).toISOString())}
                  </span>
                ) : null}
              </span>
              {timeLeft <= 300 && <span className="text-sm font-semibold">Sắp hết giờ!</span>}
            </div>
          )}
        </div>

        <div ref={resultTopRef} className="mx-auto max-w-4xl scroll-mt-4 space-y-4">
          {submitted && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
              {systemGraded
                ? '✅ Bạn đã nộp bài thành công. Hệ thống đã tự chấm bài trắc nghiệm của bạn — xem kết quả bên dưới.'
                : '✅ Bạn đã nộp bài thành công. Hệ thống đã ghi nhận câu trả lời của bạn.'}
            </div>
          )}
          {!submitted && timeExpired && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              ⏰ Đã hết thời gian làm bài. Bài thi của bạn đã được ghi nhận.
            </div>
          )}

          {/* Mô tả đề thi (thay cho thẻ thang điểm trước đây) */}
          {!submitted && !timeExpired && questionBank.description?.trim() ? (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 shadow-sm animate-in fade-in slide-in-from-top-2 duration-500">
              <div className="mb-3 flex items-center gap-2">
                <div className="h-5 w-1 rounded-full bg-primary" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-primary">
                  Mô tả đề thi
                </h3>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/85">
                {questionBank.description.trim()}
              </p>
            </div>
          ) : null}

          {/* HIỂN THỊ ĐIỂM SỐ VÀ KẾT QUẢ KHI ĐÃ CHẤM XONG */}
          {gradedSubmission && (
            <div className="overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-xl transition-all duration-500 hover:shadow-2xl">
              <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-4">
                <h3 className="text-lg font-bold tracking-tight text-foreground">
                  Kết quả bài thi của bạn
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-3">
                <div className="flex flex-col items-center justify-center rounded-xl bg-muted/30 p-4 ring-1 ring-black/5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Điểm số
                  </p>
                  <p className="mt-2 text-4xl font-black text-primary">
                    {formatTotalScore(
                      gradedSubmission.totalScore,
                      questionBank.useCriteriaScale,
                      questionBank.maxPoints
                    )}
                  </p>
                </div>
                <div className="flex flex-col items-center justify-center rounded-xl bg-muted/30 p-4 ring-1 ring-black/5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Kết quả
                  </p>
                  <div className="mt-2">
                    {gradedSubmission.outcome === 'DAT' ? (
                      <span className="inline-flex rounded-full bg-emerald-100 px-4 py-1 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200">
                        ĐẠT
                      </span>
                    ) : gradedSubmission.outcome === 'CHO_HOC_LAI' ? (
                      <span className="inline-flex rounded-full bg-rose-100 px-4 py-1 text-sm font-bold text-rose-700 ring-1 ring-rose-200">
                        THI LẠI
                      </span>
                    ) : (
                      <span className="text-sm font-medium text-muted-foreground">—</span>
                    )}
                  </div>
                </div>
                {systemGraded ? (
                  <div className="flex flex-col items-center justify-center rounded-xl bg-muted/30 p-4 ring-1 ring-black/5">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Số câu đúng
                    </p>
                    <p className="mt-2 text-4xl font-black tabular-nums text-foreground">
                      {countCorrectAnswers(
                        gradedSubmission.grades,
                        questionBank.questions.map((q) => q.id)
                      )}
                      <span className="text-2xl font-bold text-muted-foreground">
                        /{questionBank.questions.length}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Hệ thống tự chấm khi nộp bài
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col justify-center rounded-xl bg-muted/30 p-4 ring-1 ring-black/5">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Nhận xét của giáo viên
                    </p>
                    <p className="mt-2 text-sm italic text-foreground/80">
                      {gradedSubmission.graderNote || 'Không có nhận xét cụ thể.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          {gradedSubmission?.id ? <ExamFeedbackCard submissionId={gradedSubmission.id} /> : null}
          {questionBank.questions.map((q, idx) => (
            <ExamQuestionCard
              key={q.id}
              q={q}
              idx={idx}
              answer={answers[q.id] ?? ''}
              submitted={submitted || timeExpired}
              onAnswerChange={handleAnswerChange}
            />
          ))}
          <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              {submitted || timeExpired
                ? 'Đã nộp bài.'
                : `Còn ${unansweredCount} câu chưa trả lời.`}
            </p>
            {!submitted && !timeExpired && (
              <Button
                type="button"
                className="font-bold"
                onClick={() => void submitAction(false)}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang nộp bài...' : 'Nộp bài'}
              </Button>
            )}
          </div>
        </div>
      </>
    )
  }

  // Vừa bắt đầu: đề (lớp Editor) đang được gán / tải lại.
  if (allLoading || (isAttemptStarted && isPaperFetching)) {
    return (
      <div className="flex min-h-[400px] items-center justify-center text-muted-foreground">
        Đang tải dữ liệu bài thi...
      </div>
    )
  }

  if (!activeSubmission && !isAlreadySubmitted && (scheduleId || legacyClassBank)) {
    return (
      <>
        <PageHeader title="Làm bài thi" onBack={() => navigate({ to: '/exam' })} />
        <ExamStartCard
          title={scheduleDetail?.title || legacyClassBank?.title || 'Bài thi'}
          durationMinutes={durationMinutes}
          opensAtMs={opensAtMs}
          closesAtMs={closesAtMs}
          nowMs={nowMs}
          isStarting={isStarting}
          onStart={handleStartExam}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader title="Kết quả kỳ thi" onBack={() => navigate({ to: '/exam' })} />
      <ExamHistory rows={data ?? []} isLoading={isLoading} />
      <div className="mt-6 max-w-lg">
        <ClassifyResultContainer examId={examId} employeeId={employeeId} />
      </div>
    </>
  )
}
