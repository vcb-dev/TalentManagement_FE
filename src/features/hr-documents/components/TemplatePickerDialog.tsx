import { FilePlus2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { DOCUMENT_PAGE, documentContentCss } from '../editor/documentPage'
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from '../editor/documentTemplates'
import { HR_DIALOG_CLASS } from './UploadDocumentDialog'

const PREVIEW_SCALE = 0.25
const PREVIEW_CSS = `${documentContentCss('.hr-template-preview')}
.hr-template-preview table[data-borderless] td { border-color: transparent; }`

/** Ảnh thu nhỏ trang đầu của mẫu (HTML mẫu là hằng số trong code, không phải dữ liệu người dùng). */
function TemplatePreview({ template }: { template: DocumentTemplate }) {
  const p = DOCUMENT_PAGE
  return (
    <div
      aria-hidden
      className="relative overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-700"
      style={{ height: `calc(${p.heightCm}cm * ${PREVIEW_SCALE} * 0.62)` }}
    >
      <div
        className="hr-template-preview pointer-events-none absolute left-0 top-0 origin-top-left"
        style={{
          width: `${p.widthCm}cm`,
          padding: `${p.marginTopCm}cm ${p.marginRightCm}cm 0 ${p.marginLeftCm}cm`,
          transform: `scale(${PREVIEW_SCALE})`,
        }}
        dangerouslySetInnerHTML={{ __html: template.html }}
      />
      {template.id === 'blank' ? (
        <FilePlus2 className="absolute left-1/2 top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 text-slate-300" />
      ) : null}
    </div>
  )
}

export function TemplatePickerDialog({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (template: DocumentTemplate) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('max-h-[min(92vh,820px)] max-w-3xl', HR_DIALOG_CLASS)}>
        <style>{PREVIEW_CSS}</style>
        <DialogHeader>
          <DialogTitle>Soạn văn bản mới</DialogTitle>
          <DialogDescription>
            Chọn mẫu để bắt đầu. Mẫu theo thể thức văn bản hành chính (khổ A4, Times New Roman 13);
            sửa thoải mái sau khi mở.
          </DialogDescription>
        </DialogHeader>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {DOCUMENT_TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onPick(t)}
                className="group flex w-full flex-col gap-2 rounded-xl border border-slate-200 p-2 text-left transition-colors hover:border-[#006C49] hover:bg-[#006C49]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006C49]/40 dark:border-slate-700 dark:hover:border-emerald-500"
              >
                <TemplatePreview template={t} />
                <span className="px-1">
                  <span className="block text-sm font-semibold text-slate-900 group-hover:text-[#006C49] dark:text-slate-100 dark:group-hover:text-emerald-300">
                    {t.label}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500 dark:text-slate-400">
                    {t.description}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
