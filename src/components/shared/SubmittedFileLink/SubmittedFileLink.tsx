import { useState, type ReactNode } from 'react'
import { isStoredDocxUrl, resolveFileUrl } from '@/lib/utils'
import { DocxPreviewDialog } from './DocxPreviewDialog'

interface SubmittedFileLinkProps {
  url: string | null | undefined
  fileName?: string | null
  className?: string
  children: ReactNode
}

/** Link mở file bài nộp: Word (.docx) trong kho xem ngay trong trang, còn lại mở tab mới. */
export function SubmittedFileLink({ url, fileName, className, children }: SubmittedFileLinkProps) {
  const [open, setOpen] = useState(false)
  const fileUrl = resolveFileUrl(url)
  if (!fileUrl) return null

  if (!isStoredDocxUrl(fileUrl)) {
    return (
      <a href={fileUrl} target="_blank" rel="noreferrer" className={className}>
        {children}
      </a>
    )
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <DocxPreviewDialog
        url={fileUrl}
        fileName={fileName?.trim() || 'Bài nộp.docx'}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  )
}
