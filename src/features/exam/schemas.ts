import { z } from 'zod'

export const examSummaryApiSchema = z.object({
  id: z.string().uuid(),
  classId: z.string().uuid().optional(),
  scheduleId: z.string().uuid().optional(),
  title: z.string(),
  scheduledAt: z.string().datetime({ offset: true }),
  status: z.enum(['UPCOMING', 'IN_PROGRESS', 'COMPLETED']),
  hasQuestions: z.boolean().optional(),
  score: z.number().nullable().optional(),
  outcome: z.string().nullable().optional(),
  submissionId: z.string().uuid().optional(),
  /** Khung vào thi (ISO) + số phút làm bài mỗi lượt — chỉ có với lịch thi theo lịch. */
  opensAt: z.string().optional(),
  closesAt: z.string().optional(),
  durationMinutes: z.number().int().optional(),
  /** Lượt đang làm dở: hạn nộp = lúc bắt đầu + thời gian làm bài. */
  attemptDeadline: z.string().optional(),
})

export type ExamScheduleRow = z.infer<typeof examSummaryApiSchema>

export const examListApiSchema = z.object({
  data: z.array(examSummaryApiSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  totalPages: z.number(),
})

export const examResultApiSchema = z.object({
  id: z.string().uuid(),
  examId: z.string().uuid(),
  employeeId: z.string().uuid(),
  result: z.enum(['DAT', 'BAO_LUU', 'CHO_HOC_LAI', 'CHIA_TAY']),
  classifiedAt: z.string().datetime({ offset: true }),
})

export const gradeFormSchema = z.object({
  score: z.number().min(0).max(100),
  note: z.string().optional(),
})

export const examSubmissionApiSchema = z.object({
  id: z.string(),
  userId: z.string(),
  fullName: z.string(),
  teamGroup: z.string().nullable().optional(),
  classId: z.string().nullable().optional(),
  scheduleId: z.string().nullable().optional(),
  answers: z.any().optional(),
  grades: z.any().optional(),
  totalScore: z.number().nullable().optional(),
  status: z.enum(['started', 'pending', 'grading', 'done']),
  outcome: z.enum(['DAT', 'BAO_LUU', 'CHO_HOC_LAI', 'CHIA_TAY']).nullable().optional(),
  graderNote: z.string().nullable().optional(),
  gradedAt: z.string().nullable().optional(),
  /** Người chấm được phân (bài chia đều ngẫu nhiên cho các người chấm của lịch thi). */
  assignedGraderUserId: z.string().nullable().optional(),
  assignedGraderName: z.string().nullable().optional(),
  /** Người thực tế lưu điểm (có thể là admin chấm thay). */
  graderName: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Ngưỡng đạt đang áp cho bài (đề → riêng đợt → chung bài phản tư → 80) — BE tính sẵn. */
  passScore: z.number().int().nullable().optional(),
  learningClass: z
    .object({
      name: z.string(),
      examQuestions: z.any().nullable().optional(),
    })
    .nullable()
    .optional(),
  schedule: z
    .object({
      topic: z.string(),
      dateIso: z.string().optional(),
      startTime: z.string().optional(),
      examQuestions: z.any().nullable().optional(),
    })
    .nullable()
    .optional(),
  /** Đề gán ngẫu nhiên (lớp Editor) — có khi lịch thi dùng ExamPaper thay vì examQuestions JSON cũ. */
  examPaper: z
    .object({
      id: z.string().uuid(),
      code: z.string(),
      title: z.string(),
      /** false = đề chấm theo điểm: mỗi câu có điểm + nhận xét (grades[qId].note), điểm bài = tổng. */
      useCriteriaScale: z.boolean().optional(),
      /** Tổng điểm tối đa (GET /exams/my-submissions không kèm câu hỏi nên BE tính sẵn). */
      maxPoints: z.number().optional(),
      questions: z
        .array(
          z.object({
            id: z.string().uuid(),
            type: z.enum(['mcq', 'essay']),
            stem: z.string(),
            options: z.array(z.string()).nullable().optional(),
            points: z.number().int(),
            criteriaWeights: z
              .object({
                ly_thuyet: z.number().int(),
                thuc_te: z.number().int(),
                trinh_bay: z.number().int(),
              })
              .nullable()
              .optional(),
            sortOrder: z.number().int(),
          })
        )
        // GET /exams/my-submissions chỉ trả cấu hình đề (thang điểm), không kèm câu hỏi
        .default([]),
    })
    .nullable()
    .optional(),
})

/** GET /exams/grader/assigned-export — bài được phân cho người chấm + toàn bộ câu hỏi / câu trả lời. */
export const graderAssignedExportApiSchema = z.object({
  graderName: z.string(),
  exportedAt: z.string(),
  submissions: z.array(
    z.object({
      id: z.string(),
      scheduleId: z.string().nullable(),
      examTopic: z.string(),
      examDateIso: z.string().nullable(),
      examStartTime: z.string().nullable(),
      scopeLabel: z.string(),
      fullName: z.string(),
      employeeIdentifier: z.string().nullable(),
      email: z.string().nullable(),
      teamName: z.string().nullable(),
      paperCode: z.string().nullable(),
      paperTitle: z.string().nullable(),
      useCriteriaScale: z.boolean().nullable(),
      /** Tổng điểm tối đa của đề (đề chấm theo điểm); null = không gắn đề. */
      maxPoints: z.number().nullable().optional(),
      status: z.enum(['started', 'pending', 'grading', 'done']),
      startedAt: z.string(),
      submittedAt: z.string(),
      totalScore: z.number().nullable(),
      passScore: z.number().nullable(),
      outcome: z.enum(['DAT', 'BAO_LUU', 'CHO_HOC_LAI', 'CHIA_TAY']).nullable(),
      gradedAt: z.string().nullable(),
      graderNote: z.string().nullable(),
      fileName: z.string().nullable(),
      fileUrl: z.string().nullable(),
      questions: z.array(
        z.object({
          order: z.number().int(),
          stem: z.string(),
          type: z.enum(['mcq', 'essay']),
          answer: z.string(),
          score: z.number().nullable(),
          maxScore: z.number(),
          isCorrect: z.boolean().nullable(),
          criteria: z.array(z.string()),
          note: z.string(),
        })
      ),
    })
  ),
})

export type GraderAssignedExport = z.infer<typeof graderAssignedExportApiSchema>
