import { Download, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { examApi } from '@/features/exam/api'
import { downloadGraderAssignmentsExcel } from '@/features/exam/exportGraderAssignments'
import { getApiErrorMessage } from '@/lib/axios'

/**
 * Nút của người chấm thi: xuất Excel toàn bộ câu hỏi – câu trả lời của mọi bài đã nộp ở các lịch
 * thi mình nằm trong danh sách người chấm (mọi lịch thi, hoặc chỉ `scheduleId`).
 */
export function ExportAssignedGradingButton({
  count,
  scheduleId,
}: {
  /** Số bài cần chấm (hiện trên nút). */
  count: number
  scheduleId?: string
}) {
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async () => {
    if (isExporting) return
    setIsExporting(true)
    try {
      const data = await examApi.graderAssignedExport(scheduleId)
      if (data.submissions.length === 0) {
        toast.info('Chưa có bài nộp nào ở các lịch thi bạn chấm')
        return
      }
      const { submissions, questions } = await downloadGraderAssignmentsExcel(data)
      toast.success(`Đã xuất ${submissions} bài · ${questions} câu hỏi – câu trả lời`)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="h-10 gap-2 rounded-lg px-4 text-sm font-semibold"
      disabled={isExporting}
      title="Xuất Excel toàn bộ câu hỏi – câu trả lời của các bài ở lịch thi bạn chấm"
      onClick={() => void handleExport()}
    >
      {isExporting ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <Download className="h-4 w-4" aria-hidden />
      )}
      {isExporting ? 'Đang xuất…' : `Xuất Excel bài chấm (${count})`}
    </Button>
  )
}
