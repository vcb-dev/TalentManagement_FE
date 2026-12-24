import { useEffect, useRef, useState } from 'react'
import { FileUp, Loader2, Pencil, X } from 'lucide-react'
import { toast } from 'sonner'
import { BRAND_BTN_SOLID } from '@/components/shared/brandButtonStyles'
import { FormDialog } from '@/components/shared/FormDialog/FormDialog'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  HR_DOCUMENT_ACCEPT,
  formatFileSize,
  titleFromFileName,
  validateHrDocumentFile,
} from '../documentUtils'
import { useSaveHrDocument } from '../hooks'
import type { HrDocument, HrDocumentCategoryWithDocs, HrDocumentOwner } from '../types'

/** Control trong modal theo màu thương hiệu xanh thay vì tím mặc định — như `FormDialog`. */
export const HR_DIALOG_CLASS =
  '[--primary:var(--button)] [--ring:var(--button)] dark:[--primary:158_64%_52%] dark:[--ring:158_64%_52%]'

export type UploadDialogMode =
  | { kind: 'upload'; categoryId?: string }
  | { kind: 'edit'; doc: HrDocument }
  | { kind: 'replace'; doc: HrDocument }

const FORM_ID = 'hr-document-upload-form'

const selectClass =
  'h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-[#006C49] focus:ring-2 focus:ring-[#006C49]/20 dark:bg-slate-900'

export function UploadDocumentDialog({
  owner,
  mode,
  categories,
  onOpenChange,
}: {
  owner: HrDocumentOwner
  mode: UploadDialogMode | null
  categories: HrDocumentCategoryWithDocs[]
  onOpenChange: (open: boolean) => void
}) {
  const open = mode !== null
  const save = useSaveHrDocument(owner)
  const fileInput = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [title, setTitle] = useState('')
  const [issuedOn, setIssuedOn] = useState('')
  const [expiresOn, setExpiresOn] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const doc = mode && mode.kind !== 'upload' ? mode.doc : null
  const needsFile = mode?.kind === 'upload' || mode?.kind === 'replace'
  const multiple = mode?.kind === 'upload' && files.length > 1
  // Danh sách đầu mục đổi tham chiếu mỗi lần làm mới (vd. sau từng file khi tải nhiều file) —
  // chỉ đặt lại form khi mở hộp thoại / đổi chế độ.
  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  useEffect(() => {
    if (!mode) return
    const categories = categoriesRef.current
    setFiles([])
    setError(null)
    setProgress(null)
    if (mode.kind === 'upload') {
      setCategoryId(mode.categoryId ?? categories[0]?.id ?? '')
      setTitle('')
      setIssuedOn('')
      setExpiresOn('')
      setNote('')
    } else {
      setCategoryId(mode.doc.categoryId)
      setTitle(mode.doc.title)
      setIssuedOn(mode.doc.issuedOn ?? '')
      setExpiresOn(mode.doc.expiresOn ?? '')
      setNote(mode.doc.note ?? '')
    }
  }, [mode])

  const pickFiles = (list: FileList | null) => {
    const picked = Array.from(list ?? [])
    if (!picked.length) return
    const allowMany = mode?.kind === 'upload'
    const chosen = allowMany ? picked : picked.slice(0, 1)
    const invalid = chosen.map((f) => [f, validateHrDocumentFile(f)] as const).find(([, e]) => e)
    if (invalid) {
      setError(`${invalid[0].name}: ${invalid[1]}`)
      return
    }
    setError(null)
    setFiles(chosen)
    if (chosen.length === 1 && (mode?.kind === 'upload' || !title.trim())) {
      setTitle(titleFromFileName(chosen[0]!.name))
    }
  }

  const busy = save.isPending || progress !== null

  const submit = async () => {
    if (!mode) return
    if (!categoryId) return setError('Chọn đầu mục')
    if (needsFile && !files.length) return setError('Chọn file cần tải lên')
    if (!multiple && !title.trim()) return setError('Nhập tên tài liệu')
    if (issuedOn && expiresOn && expiresOn < issuedOn) {
      return setError('Ngày hết hạn phải sau ngày ký / hiệu lực')
    }
    setError(null)
    const meta = {
      categoryId,
      issuedOn: issuedOn || null,
      expiresOn: expiresOn || null,
      note: note.trim() || null,
    }
    try {
      if (mode.kind === 'upload') {
        setProgress({ done: 0, total: files.length })
        for (const [i, file] of files.entries()) {
          await save.mutateAsync({
            input: { ...meta, file, title: multiple ? titleFromFileName(file.name) : title.trim() },
          })
          setProgress({ done: i + 1, total: files.length })
        }
        toast.success(
          files.length > 1 ? `Đã tải lên ${files.length} tài liệu` : 'Đã tải tài liệu lên'
        )
      } else {
        await save.mutateAsync({
          id: mode.doc.id,
          input: { ...meta, title: title.trim(), file: files[0] },
        })
        toast.success(mode.kind === 'replace' ? 'Đã thay file' : 'Đã lưu thông tin tài liệu')
      }
      onOpenChange(false)
    } catch {
      // Lỗi đã hiện toast trong hook; giữ hộp thoại để thử lại.
    } finally {
      setProgress(null)
    }
  }

  const heading =
    mode?.kind === 'upload'
      ? 'Tải tài liệu lên'
      : mode?.kind === 'replace'
        ? 'Thay file'
        : 'Sửa thông tin tài liệu'

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next)
      }}
      icon={
        mode?.kind === 'edit' ? (
          <Pencil className="size-5" aria-hidden />
        ) : (
          <FileUp className="size-5" aria-hidden />
        )
      }
      title={heading}
      description={
        owner.kind === 'library'
          ? 'Tài liệu trong kho chỉ tài khoản quản trị xem được.'
          : 'Nhân sự xem và tải được giấy tờ trong hồ sơ của chính mình.'
      }
      className="max-w-xl"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Huỷ
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            disabled={busy}
            className={cn('gap-2 font-semibold', BRAND_BTN_SOLID)}
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {progress && progress.total > 1
              ? `Đang tải ${progress.done}/${progress.total}…`
              : mode?.kind === 'upload'
                ? 'Tải lên'
                : 'Lưu'}
          </Button>
        </div>
      }
    >
      <form
        id={FORM_ID}
        className="min-w-0 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {needsFile || doc?.kind === 'FILE' ? (
          <div className="space-y-2">
            <Label>
              {mode?.kind === 'edit' ? 'File' : 'File tài liệu'}
              {needsFile ? <span className="text-destructive"> *</span> : null}
            </Label>
            {mode?.kind === 'edit' && doc?.kind === 'FILE' && !files.length ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                {doc.fileName} · {formatFileSize(doc.sizeBytes)}
              </p>
            ) : null}
            {needsFile ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInput.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    fileInput.current?.click()
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragOver(false)
                  pickFiles(e.dataTransfer.files)
                }}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors',
                  dragOver
                    ? 'border-[#006C49] bg-[#006C49]/5'
                    : 'border-slate-300 hover:border-[#006C49]/60 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900'
                )}
              >
                <FileUp className="size-6 text-[#006C49] dark:text-emerald-400" aria-hidden />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  Kéo thả file vào đây hoặc bấm để chọn
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  PDF, Word, Excel, ảnh JPG/PNG/WebP · tối đa 20MB mỗi file
                  {mode?.kind === 'upload' ? ' · chọn được nhiều file' : ''}
                </span>
              </div>
            ) : null}
            <input
              ref={fileInput}
              type="file"
              className="hidden"
              accept={HR_DOCUMENT_ACCEPT}
              multiple={mode?.kind === 'upload'}
              onChange={(e) => {
                pickFiles(e.target.files)
                e.target.value = ''
              }}
            />
            {files.length ? (
              <ul className="space-y-1">
                {files.map((f) => (
                  <li
                    key={`${f.name}-${f.size}`}
                    className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm dark:bg-slate-900"
                  >
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {formatFileSize(f.size)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Bỏ ${f.name}`}
                      className="rounded p-0.5 text-slate-400 hover:text-slate-700"
                      onClick={() => setFiles((prev) => prev.filter((x) => x !== f))}
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="hr-doc-category">
            Đầu mục <span className="text-destructive">*</span>
          </Label>
          <select
            id="hr-doc-category"
            className={selectClass}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {multiple ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Mỗi file thành một tài liệu, tên tài liệu lấy theo tên file.
          </p>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="hr-doc-title">
              Tên tài liệu <span className="text-destructive">*</span>
            </Label>
            <Input
              id="hr-doc-title"
              value={title}
              maxLength={200}
              autoComplete="off"
              placeholder="VD: Hợp đồng lao động chính thức 2026"
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Ngày ký / hiệu lực</Label>
            <DatePicker value={issuedOn} onChange={setIssuedOn} clearable placeholder="Không có" />
          </div>
          <div className="space-y-2">
            <Label>Ngày hết hạn</Label>
            <DatePicker
              value={expiresOn}
              onChange={setExpiresOn}
              clearable
              min={issuedOn || undefined}
              placeholder="Không có"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="hr-doc-note">Ghi chú</Label>
          <Textarea
            id="hr-doc-note"
            rows={2}
            maxLength={2000}
            value={note}
            placeholder="VD: Bản scan có chữ ký hai bên"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </form>
    </FormDialog>
  )
}
