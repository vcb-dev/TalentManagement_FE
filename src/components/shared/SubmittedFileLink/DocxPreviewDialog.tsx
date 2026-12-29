import { useQuery } from '@tanstack/react-query'
import { Download, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/shared/ErrorState'

interface DocxPreviewDialogProps {
  url: string
  fileName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Lưu với tên gốc của người nộp (link kho file chỉ có mã số, tải thẳng sẽ ra tên khó hiểu). */
function saveAs(file: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = objectUrl
  a.download = /\.docx$/i.test(fileName) ? fileName : `${fileName}.docx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
}

/**
 * Xem file Word ngay trong trang. Không dùng trình xem online của Microsoft: kho file nằm trong mạng
 * nội bộ nên máy chủ Microsoft không tải được, và bài của nhân viên không phải gửi ra ngoài.
 */
export function DocxPreviewDialog({ url, fileName, open, onOpenChange }: DocxPreviewDialogProps) {
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['docx-preview', url],
    queryFn: async () => (await import('./loadDocxPreview')).loadDocxPreview(url),
    enabled: open,
    // File trong kho không bao giờ bị ghi đè (đường dẫn có mốc thời gian).
    staleTime: Infinity,
    retry: 1,
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92vh] max-h-[92vh] max-w-5xl flex-col gap-3 overflow-hidden p-4 sm:p-5">
        <DialogHeader className="shrink-0 gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <DialogTitle className="truncate text-base" title={fileName}>
              {fileName}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Bản xem nhanh, cách trình bày có thể hơi khác Word. Cần đúng nguyên bản thì tải về.
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 self-start sm:self-center"
            onClick={() => (data ? saveAs(data.file, fileName) : window.open(url, '_blank'))}
          >
            <Download className="h-3.5 w-3.5" />
            Tải về
          </Button>
        </DialogHeader>

        {data ? (
          // Không có `allow-scripts` / `allow-same-origin`: nội dung file không chạm được vào phiên đăng nhập.
          <iframe
            title={`Nội dung file ${fileName}`}
            srcDoc={data.html}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            className="min-h-0 w-full flex-1 rounded-lg border border-border bg-slate-100"
          />
        ) : isError && !isFetching ? (
          <ErrorState
            title="Không mở được file Word này"
            description="Thử lại, hoặc bấm Tải về để mở bằng Word trên máy."
            onRetry={() => void refetch()}
            className="flex-1"
          />
        ) : (
          <div
            role="status"
            className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang mở file…
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
