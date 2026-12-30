import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Loader2 } from 'lucide-react'
import { ErrorState } from '@/components/shared/ErrorState'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { SheetPreview } from '../editor/sheetPreview'
import { fetchStoredFileBytes } from '../fileActions'
import { hrDocumentKeys } from '../queryKeys'
import type { HrDocument, HrDocumentOwner } from '../types'
import { HR_DIALOG_CLASS } from './UploadDocumentDialog'

/** Xem file Excel ngay trong trang (chỉ đọc): mỗi trang tính một thẻ, nội dung dạng bảng. */
export function SheetPreviewDialog({
  owner,
  doc,
  onDownload,
  onClose,
}: {
  owner: HrDocumentOwner
  doc: HrDocument
  onDownload: () => void
  onClose: () => void
}) {
  const [selected, setSelected] = useState(0)
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: [...hrDocumentKeys.detail(owner, doc.id), 'sheet-preview'],
    queryFn: async () => {
      const [{ readSheetPreviews }, bytes] = await Promise.all([
        import('../editor/sheetPreview'),
        fetchStoredFileBytes(owner, doc),
      ])
      return readSheetPreviews(bytes)
    },
    // File có thể vừa được thay → mỗi lần mở đọc lại.
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const sheet = data?.[selected]

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        className={cn(
          'flex h-[92vh] max-h-[92vh] max-w-6xl flex-col gap-3 overflow-hidden p-4 sm:p-5',
          HR_DIALOG_CLASS
        )}
      >
        <DialogHeader className="shrink-0 gap-2 pr-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <DialogTitle className="truncate text-base" title={doc.title}>
              {doc.title}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Bản xem nhanh dạng bảng. Cần công thức, biểu đồ hoặc đúng nguyên bản thì tải về.
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 self-start sm:self-center"
            onClick={onDownload}
          >
            <Download className="size-3.5" /> Tải về
          </Button>
        </DialogHeader>

        {data && data.length > 1 ? (
          <div
            role="tablist"
            aria-label="Trang tính"
            className="flex shrink-0 gap-1 overflow-x-auto"
          >
            {data.map((s, i) => (
              <button
                key={s.name}
                type="button"
                role="tab"
                aria-selected={i === selected}
                onClick={() => setSelected(i)}
                className={cn(
                  'h-8 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors',
                  i === selected
                    ? 'bg-[#006C49]/10 text-[#006C49] dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                {s.name}
              </button>
            ))}
          </div>
        ) : null}

        {data ? (
          sheet?.rows.length ? (
            <SheetTable sheet={sheet} />
          ) : (
            <p className="flex-1 py-10 text-center text-sm text-slate-500">Trang tính trống.</p>
          )
        ) : isError && !isFetching ? (
          <ErrorState
            title="Không mở được file Excel này"
            description="Thử lại, hoặc bấm Tải về để mở bằng Excel trên máy."
            onRetry={() => void refetch()}
            className="flex-1"
          />
        ) : (
          <div
            role="status"
            className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500"
          >
            <Loader2 className="size-4 animate-spin text-[#006C49]" aria-hidden /> Đang mở file…
          </div>
        )}
        {sheet?.truncated ? (
          <p className="shrink-0 text-xs text-amber-700 dark:text-amber-300">
            Bảng quá lớn nên chỉ hiện phần đầu. Tải về để xem đủ.
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function SheetTable({ sheet }: { sheet: SheetPreview }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
      <table className="border-collapse bg-white text-sm text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <tbody>
          {sheet.rows.map((row, r) => (
            <tr key={r}>
              <th
                scope="row"
                className="sticky left-0 border border-slate-200 bg-slate-50 px-2 text-center text-xs font-normal tabular-nums text-slate-500 dark:border-slate-800 dark:bg-slate-900"
              >
                {r + 1}
              </th>
              {row.map((cell, c) =>
                cell ? (
                  <td
                    key={c}
                    colSpan={cell.colSpan}
                    rowSpan={cell.rowSpan}
                    className={cn(
                      'h-7 min-w-16 max-w-md whitespace-pre-wrap border border-slate-200 px-2 py-1 align-top dark:border-slate-800',
                      cell.numeric && 'text-right tabular-nums'
                    )}
                  >
                    {cell.text}
                  </td>
                ) : null
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
