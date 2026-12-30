import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Download,
  FilePen,
  Info,
  Loader2,
  Pencil,
  Printer,
  Save,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog/ConfirmDialog'
import { BRAND_BTN_SOLID } from '@/components/shared/brandButtonStyles'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/axios'
import { cn } from '@/lib/utils'
import { hrDocumentApi } from '../api'
import { formatDateVi, safeDownloadName } from '../documentUtils'
import type { DocumentTemplate } from '../editor/documentTemplates'
import { docxBlobFromContent } from '../editor/exportDocx'
import { wordToEditorHtml } from '../editor/importWord'
import { printDocument } from '../editor/printDocument'
import { WordEditorView, useDocumentEditor } from '../editor/WordEditor'
import { downloadStoredFile, fetchStoredFileBytes, saveBlob } from '../fileActions'
import { useSaveHrDocument } from '../hooks'
import type { HrDocument, HrDocumentCategoryWithDocs, HrDocumentOwner } from '../types'
import { HR_DIALOG_CLASS } from './UploadDocumentDialog'

export type EditorSession =
  | { kind: 'new'; categoryId: string; template: DocumentTemplate }
  /** Văn bản soạn thảo đã lưu. */
  | { kind: 'open'; doc: HrDocument; mode: 'view' | 'edit' }
  /** File Word → mở bằng trình soạn thảo; lưu xong tài liệu thành văn bản soạn thảo, giữ file gốc. */
  | { kind: 'convert'; doc: HrDocument; mode: 'view' | 'edit' }

type Loaded = {
  html: string
  title: string
  categoryId: string
  issuedOn: string
  expiresOn: string
  note: string
  originalFileName: string | null
}

const headerButton =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'

function downloadOriginal(owner: HrDocumentOwner, doc: HrDocument) {
  void downloadStoredFile(owner, doc).catch((err: unknown) =>
    toast.error(getApiErrorMessage(err) || 'Không tải được file gốc')
  )
}

export function DocumentEditorDialog({
  owner,
  session,
  categories,
  canManage,
  onClose,
}: {
  owner: HrDocumentOwner
  session: EditorSession
  categories: HrDocumentCategoryWithDocs[]
  canManage: boolean
  onClose: () => void
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  // Xem trước, bấm "Chỉnh sửa" mới bật trình soạn thảo ngay trên trang đang xem.
  const [editing, setEditing] = useState(
    canManage && (session.kind === 'new' || session.mode === 'edit')
  )
  // `owner` thường là object tạo mới mỗi lần render — chỉ nạp lại khi đổi phiên soạn thảo.
  const ownerRef = useRef(owner)
  useEffect(() => {
    ownerRef.current = owner
  }, [owner])

  useEffect(() => {
    let cancelled = false
    const owner = ownerRef.current
    const load = async (): Promise<Loaded> => {
      if (session.kind === 'new') {
        return {
          html: session.template.html,
          title: session.template.title,
          categoryId: session.categoryId,
          issuedOn: '',
          expiresOn: '',
          note: '',
          originalFileName: null,
        }
      }
      const detail = await hrDocumentApi.get(owner, session.doc.id)
      const base = {
        title: detail.title,
        categoryId: detail.categoryId,
        issuedOn: detail.issuedOn ?? '',
        expiresOn: detail.expiresOn ?? '',
        note: detail.note ?? '',
        originalFileName: detail.hasFile ? detail.fileName : null,
      }
      if (session.kind === 'open') return { ...base, html: detail.contentHtml ?? '<p></p>' }
      const bytes = await fetchStoredFileBytes(owner, session.doc)
      return { ...base, html: await wordToEditorHtml(bytes) }
    }
    load()
      .then((value) => {
        if (!cancelled) setLoaded(value)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            getApiErrorMessage(err) ||
              (err instanceof Error ? err.message : 'Không mở được tài liệu')
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [session])

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        // Đang soạn thảo thì EditorBody tự xử lý đóng (hỏi nếu chưa lưu).
        if (!open && !(loaded && editing)) onClose()
      }}
    >
      <DialogContent
        className={cn(
          'left-0 top-0 flex h-[100dvh] max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-slate-100 p-0 dark:bg-slate-950 [&>button:last-child]:hidden',
          HR_DIALOG_CLASS
        )}
        // Esc không đóng trình soạn thảo (tránh mất bài đang viết); chỉ đóng popup con.
        onEscapeKeyDown={(e) => {
          if (loaded && editing) e.preventDefault()
        }}
      >
        <DialogTitle className="sr-only">
          {session.kind === 'new' ? 'Soạn văn bản mới' : session.doc.title}
        </DialogTitle>
        <DialogDescription className="sr-only">Trình soạn thảo văn bản khổ A4</DialogDescription>
        {loaded ? (
          <EditorBody
            // Kéo giãn cột bảng chỉ bật được lúc tạo trình soạn thảo → dựng lại khi từ xem sang sửa.
            key={editing ? 'edit' : 'view'}
            owner={owner}
            session={session}
            loaded={loaded}
            categories={categories}
            canManage={canManage}
            editing={editing}
            onEdit={() => setEditing(true)}
            onClose={onClose}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            {loadError ? (
              <>
                <TriangleAlert className="size-8 text-amber-500" aria-hidden />
                <p className="max-w-md text-sm text-slate-700 dark:text-slate-200">{loadError}</p>
                <div className="flex gap-2">
                  {session.kind === 'convert' ? (
                    <button
                      type="button"
                      className={headerButton}
                      onClick={() => downloadOriginal(owner, session.doc)}
                    >
                      <Download className="size-4" /> Tải về
                    </button>
                  ) : null}
                  <button type="button" className={headerButton} onClick={onClose}>
                    Đóng
                  </button>
                </div>
              </>
            ) : (
              <>
                <Loader2 className="size-7 animate-spin text-[#006C49]" aria-hidden />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {session.kind === 'convert' ? 'Đang mở file Word…' : 'Đang mở tài liệu…'}
                </p>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function EditorBody({
  owner,
  session,
  loaded,
  categories,
  canManage,
  editing,
  onEdit,
  onClose,
}: {
  owner: HrDocumentOwner
  session: EditorSession
  loaded: Loaded
  categories: HrDocumentCategoryWithDocs[]
  canManage: boolean
  /** `false` = chỉ xem. */
  editing: boolean
  onEdit: () => void
  onClose: () => void
}) {
  const save = useSaveHrDocument(owner)
  const [docId, setDocId] = useState<string | null>(session.kind === 'new' ? null : session.doc.id)
  const [title, setTitle] = useState(loaded.title)
  const [categoryId, setCategoryId] = useState(loaded.categoryId)
  const [issuedOn, setIssuedOn] = useState(loaded.issuedOn)
  const [expiresOn, setExpiresOn] = useState(loaded.expiresOn)
  const [note, setNote] = useState(loaded.note)
  // Mở file Word để sửa = có thay đổi chưa lưu ngay từ đầu.
  const [dirty, setDirty] = useState(editing && session.kind === 'convert')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [showInfo, setShowInfo] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [exporting, setExporting] = useState(false)
  const markDirty = useCallback(() => setDirty(true), [])
  const editor = useDocumentEditor({
    content: loaded.html,
    editable: editing,
    onDirty: markDirty,
  })

  const categoryName = categories.find((c) => c.id === categoryId)?.name ?? ''
  const fileTitle = title.trim() || 'Văn bản chưa đặt tên'

  const requestClose = () => {
    if (dirty) setConfirmClose(true)
    else onClose()
  }

  const doSave = async () => {
    if (!editor || !editing || save.isPending) return
    if (!title.trim()) {
      toast.error('Nhập tên tài liệu trước khi lưu')
      return
    }
    if (editor.isEmpty) {
      toast.error('Văn bản đang trống')
      return
    }
    if (issuedOn && expiresOn && expiresOn < issuedOn) {
      toast.error('Ngày hết hạn phải sau ngày ký / hiệu lực')
      setShowInfo(true)
      return
    }
    try {
      const saved = await save.mutateAsync({
        id: docId ?? undefined,
        input: {
          title: title.trim(),
          categoryId,
          issuedOn: issuedOn || null,
          expiresOn: expiresOn || null,
          note: note.trim() || null,
          contentHtml: editor.getHTML(),
        },
      })
      setDocId(saved.id)
      setDirty(false)
      setSavedAt(new Date())
      toast.success(
        session.kind === 'convert' && !savedAt ? 'Đã lưu — file gốc vẫn được giữ' : 'Đã lưu văn bản'
      )
    } catch {
      // Hook đã báo lỗi.
    }
  }

  // Ctrl/Cmd + S = lưu; nhắc khi rời trang lúc chưa lưu.
  const saveRef = useRef(doSave)
  useEffect(() => {
    saveRef.current = doSave
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void saveRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const exportDocx = async () => {
    if (!editor) return
    setExporting(true)
    try {
      const blob = await docxBlobFromContent(editor.getJSON(), fileTitle)
      saveBlob(blob, safeDownloadName(fileTitle, 'docx'))
    } catch {
      toast.error('Không xuất được file Word')
    } finally {
      setExporting(false)
    }
  }

  const print = () => {
    if (!editor) return
    if (!printDocument(editor.getHTML(), fileTitle)) {
      toast.error('Trình duyệt đã chặn cửa sổ in — cho phép popup rồi thử lại')
    }
  }

  // Người chỉ xem không cần trạng thái lưu.
  const status = !editing
    ? ''
    : save.isPending
      ? 'Đang lưu…'
      : dirty
        ? 'Chưa lưu thay đổi'
        : savedAt
          ? `Đã lưu lúc ${savedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
          : docId
            ? 'Đã lưu'
            : ''

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 sm:px-4">
        <button
          type="button"
          onClick={requestClose}
          aria-label={editing ? 'Đóng trình soạn thảo' : 'Đóng'}
          title="Đóng"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="size-5" />
        </button>
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#006C49]/10 text-[#006C49] dark:bg-emerald-500/15 dark:text-emerald-300"
        >
          <FilePen className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              aria-label="Tên tài liệu"
              value={title}
              maxLength={200}
              placeholder="Đặt tên tài liệu…"
              onChange={(e) => {
                setTitle(e.target.value)
                setDirty(true)
              }}
              className="w-full min-w-0 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-base font-semibold text-slate-900 outline-none hover:border-slate-200 focus:border-[#006C49] dark:text-slate-100 dark:hover:border-slate-700"
            />
          ) : (
            <p className="truncate px-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
              {fileTitle}
            </p>
          )}
          <p className="flex flex-wrap items-center gap-x-2 px-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{categoryName}</span>
            {status ? (
              <span className={cn(dirty && 'font-medium text-amber-700 dark:text-amber-300')}>
                · {status}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={cn(
              headerButton,
              showInfo && 'border-[#006C49]/50 text-[#006C49] dark:text-emerald-300'
            )}
            aria-pressed={showInfo}
            onClick={() => setShowInfo((v) => !v)}
          >
            <Info className="size-4" /> Thông tin
          </button>
          {!editing && session.kind === 'convert' ? (
            <button
              type="button"
              className={headerButton}
              onClick={() => downloadOriginal(owner, session.doc)}
            >
              <Download className="size-4" /> Tải file gốc
            </button>
          ) : (
            <button
              type="button"
              className={headerButton}
              onClick={() => void exportDocx()}
              disabled={exporting}
            >
              {exporting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}{' '}
              Tải Word
            </button>
          )}
          <button type="button" className={headerButton} onClick={print}>
            <Printer className="size-4" /> In / PDF
          </button>
          {canManage && !editing ? (
            <button
              type="button"
              onClick={onEdit}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold',
                BRAND_BTN_SOLID
              )}
            >
              <Pencil className="size-4" /> Chỉnh sửa
            </button>
          ) : null}
          {editing ? (
            <button
              type="button"
              onClick={() => void doSave()}
              disabled={save.isPending}
              title="Lưu (Ctrl+S)"
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold disabled:opacity-60',
                BRAND_BTN_SOLID
              )}
            >
              {save.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}{' '}
              Lưu
            </button>
          ) : null}
        </div>
      </header>

      {session.kind === 'convert' && !editing ? (
        <p className="shrink-0 border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Bản xem nhanh, cách trình bày có thể hơi khác Word. Cần đúng nguyên bản thì tải file gốc.
        </p>
      ) : null}
      {session.kind === 'convert' && editing && !savedAt ? (
        <p className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
          Đã mở “{loaded.originalFileName}” để sửa. Phông chữ, màu chữ, đầu trang / chân trang của
          file gốc có thể không giữ nguyên — kiểm tra lại trước khi lưu. File gốc vẫn được giữ để
          tải về.
        </p>
      ) : null}

      <div className="flex min-h-0 flex-1">
        <WordEditorView editor={editor} editable={editing} />
        {showInfo ? (
          <aside className="hidden w-80 shrink-0 space-y-4 overflow-y-auto border-l border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:block">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Thông tin tài liệu
            </h2>
            <div className="space-y-2">
              <Label htmlFor="hr-editor-category">Đầu mục</Label>
              <select
                id="hr-editor-category"
                disabled={!editing}
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value)
                  setDirty(true)
                }}
                className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus:border-[#006C49] disabled:opacity-70 dark:bg-slate-900"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Ngày ký / hiệu lực</Label>
              {editing ? (
                <DatePicker
                  value={issuedOn}
                  clearable
                  placeholder="Không có"
                  onChange={(v) => {
                    setIssuedOn(v)
                    setDirty(true)
                  }}
                />
              ) : (
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {formatDateVi(issuedOn) || '—'}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Ngày hết hạn</Label>
              {editing ? (
                <DatePicker
                  value={expiresOn}
                  clearable
                  min={issuedOn || undefined}
                  placeholder="Không có"
                  onChange={(v) => {
                    setExpiresOn(v)
                    setDirty(true)
                  }}
                />
              ) : (
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {formatDateVi(expiresOn) || '—'}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="hr-editor-note">Ghi chú</Label>
              {editing ? (
                <Textarea
                  id="hr-editor-note"
                  rows={3}
                  maxLength={2000}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value)
                    setDirty(true)
                  }}
                />
              ) : (
                <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-200">
                  {note || '—'}
                </p>
              )}
            </div>
            {loaded.originalFileName && session.kind !== 'new' ? (
              <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">File gốc</p>
                <p className="break-all text-sm text-slate-800 dark:text-slate-100">
                  {loaded.originalFileName}
                </p>
                <button
                  type="button"
                  className="text-sm font-medium text-[#006C49] hover:underline dark:text-emerald-400"
                  onClick={() => downloadOriginal(owner, session.doc)}
                >
                  Tải file gốc
                </button>
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Đóng mà không lưu?"
        description="Các thay đổi chưa lưu trong văn bản này sẽ mất."
        confirmLabel="Đóng, không lưu"
        cancelLabel="Ở lại"
        destructive
        onConfirm={onClose}
      />
    </div>
  )
}
