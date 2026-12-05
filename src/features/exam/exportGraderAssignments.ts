import { format } from 'date-fns'
import { formatPoints, formatTotalScore } from '@/features/exam-papers/scoring'
import {
  CORRECT_TONE,
  CRITERIA_LABEL,
  OUTCOME_LABEL,
  OUTCOME_TONE,
  SUBMISSION_STATUS_LABEL,
  SUBMISSION_TONE,
  downloadSheetsAsExcel,
  excelDate,
  excelDateTime,
  text,
  type CellValue,
  type ExportSheet,
} from '@/features/manager/exportExamData'
import { graderScoresText } from './graderLabel'
import type { GraderAssignedExport } from './schemas'

type Submission = GraderAssignedExport['submissions'][number]
type Question = Submission['questions'][number]

/** Kết quả câu trắc nghiệm (đã tự chấm); câu tự luận để trống. */
function correctnessLabel(q: Question): string {
  if (q.isCorrect === null) return ''
  if (!q.answer.trim()) return 'Bỏ trống'
  return q.isCorrect ? 'Đúng' : 'Sai'
}

/** "8/10", "75/100" — điểm câu theo thang của đề; chưa chấm → trống. */
function questionScoreLabel(q: Question): string {
  if (q.score === null) return ''
  return `${formatPoints(q.score)}/${formatPoints(q.maxScore)}`
}

function paperLabel(s: Submission): string {
  if (!s.paperCode) return ''
  return s.paperTitle ? `${s.paperCode} – ${s.paperTitle}` : s.paperCode
}

/** Câu trả lời hiển thị trong file: bài nộp dạng file chỉ có link ở sheet danh sách. */
function answerText(s: Submission, q: Question): string {
  const answer = text(q.answer)
  if (answer) return answer
  return s.fileUrl ? '(Bài nộp dạng file — xem link ở sheet "Danh sách bài")' : '(Bỏ trống)'
}

/**
 * 2 sheet cho người chấm thi:
 * - "Danh sách bài": mỗi bài một dòng (học viên, kỳ thi, đề, trạng thái, điểm TB + điểm từng
 *   người chấm…).
 * - "Câu hỏi & trả lời": mỗi câu một dòng, đủ nội dung câu hỏi và câu trả lời để đọc / chấm;
 *   các câu của cùng một bài nằm liền nhau, xen kẽ nền theo bài.
 * Thứ tự bài giữ như BE trả (kỳ thi mới nhất trước, trong kỳ thi theo tên học viên).
 */
export function buildGraderExportSheets(data: GraderAssignedExport): ExportSheet[] {
  const examKeys = new Map<string, number>()
  const examGroup = (s: Submission) => {
    const key = s.scheduleId ?? s.examTopic
    if (!examKeys.has(key)) examKeys.set(key, examKeys.size)
    return examKeys.get(key)!
  }

  const listRows: CellValue[][] = []
  const listGroups: number[] = []
  const qaRows: CellValue[][] = []
  const qaGroups: number[] = []

  data.submissions.forEach((s, i) => {
    const order = i + 1
    listGroups.push(examGroup(s))
    listRows.push([
      order,
      s.fullName,
      s.employeeIdentifier ?? '',
      s.teamName ?? '',
      s.examTopic,
      s.scopeLabel,
      s.examDateIso ? excelDate(s.examDateIso) : null,
      paperLabel(s),
      excelDateTime(s.submittedAt),
      SUBMISSION_STATUS_LABEL[s.status],
      s.totalScore === null ? '' : formatTotalScore(s.totalScore, s.useCriteriaScale, s.maxPoints),
      s.outcome ? OUTCOME_LABEL[s.outcome] : '',
      graderScoresText(s.graderScores),
      s.questions.length,
      s.fileUrl ? { text: s.fileName ?? 'File bài làm', hyperlink: s.fileUrl } : '',
      text(s.graderNote),
    ])

    for (const q of s.questions) {
      qaGroups.push(i)
      qaRows.push([
        order,
        s.fullName,
        s.employeeIdentifier ?? '',
        s.examTopic,
        s.paperCode ?? '',
        q.order,
        q.type === 'mcq' ? 'Trắc nghiệm' : 'Tự luận',
        text(q.stem) || '(Câu không còn trong đề)',
        answerText(s, q),
        correctnessLabel(q),
        questionScoreLabel(q),
        q.criteria.map((c) => CRITERIA_LABEL.get(c) ?? c).join(', '),
        text(q.note),
      ])
    }
  })

  return [
    {
      name: 'Danh sách bài',
      title: `BÀI THI CẦN CHẤM — ${data.graderName.toUpperCase()}`,
      note: `${examKeys.size} kỳ thi`,
      columns: [
        { header: 'STT bài', width: 6, kind: 'index' },
        { header: 'Họ và tên', width: 24, kind: 'text', bold: true },
        { header: 'Mã định danh', width: 10, kind: 'center' },
        { header: 'Team', width: 18, kind: 'clip' },
        { header: 'Kỳ thi', width: 28, kind: 'clip' },
        { header: 'Lớp / Team dự thi', width: 26, kind: 'clip' },
        { header: 'Ngày thi', width: 11, kind: 'date' },
        { header: 'Đề được gán', width: 22, kind: 'clip' },
        { header: 'Nộp lúc', width: 16, kind: 'datetime' },
        { header: 'Trạng thái chấm', width: 13, kind: 'center', tone: SUBMISSION_TONE },
        { header: 'Điểm (TB)', width: 9, kind: 'center', bold: true },
        { header: 'Kết quả', width: 12, kind: 'center', tone: OUTCOME_TONE },
        { header: 'Điểm từng người chấm', width: 34, kind: 'long' },
        { header: 'Số câu', width: 7, kind: 'number' },
        { header: 'File bài làm', width: 26, kind: 'link' },
        { header: 'Nhận xét chung', width: 40, kind: 'long' },
      ],
      frozenColumns: 2,
      rows: listRows,
      rowGroups: listGroups,
    },
    {
      name: 'Câu hỏi & trả lời',
      title: 'CÂU HỎI & CÂU TRẢ LỜI',
      note: 'Các câu của cùng một bài nằm liền nhau (cùng "STT bài")',
      columns: [
        { header: 'STT bài', width: 6, kind: 'index' },
        { header: 'Họ và tên', width: 22, kind: 'text', bold: true },
        { header: 'Mã định danh', width: 10, kind: 'center' },
        { header: 'Kỳ thi', width: 24, kind: 'clip' },
        { header: 'Đề', width: 12, kind: 'clip' },
        { header: 'Câu', width: 5, kind: 'center' },
        { header: 'Loại câu', width: 11, kind: 'center' },
        { header: 'Nội dung câu hỏi', width: 50, kind: 'long' },
        { header: 'Câu trả lời', width: 70, kind: 'long' },
        { header: 'Đúng / Sai', width: 10, kind: 'center', tone: CORRECT_TONE },
        { header: 'Điểm câu', width: 9, kind: 'center', bold: true },
        { header: 'Tiêu chí đạt', width: 22, kind: 'text' },
        { header: 'Nhận xét', width: 36, kind: 'long' },
      ],
      frozenColumns: 2,
      rows: qaRows,
      rowGroups: qaGroups,
      // Đọc trọn câu trả lời ngay trong ô (Excel giới hạn dòng cao 409pt ≈ 30 dòng chữ).
      maxLines: 30,
    },
  ]
}

export async function downloadGraderAssignmentsExcel(
  data: GraderAssignedExport
): Promise<{ submissions: number; questions: number }> {
  const sheets = buildGraderExportSheets(data)
  await downloadSheetsAsExcel(
    sheets,
    `Người chấm: ${data.graderName}   ·   ${data.submissions.length} bài`,
    (at) => `bai-thi-can-cham-${format(at, 'yyyyMMdd-HHmm')}.xlsx`
  )
  return { submissions: data.submissions.length, questions: sheets[1]?.rows.length ?? 0 }
}
