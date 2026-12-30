import type { ReactNode } from 'react'
import {
  Download,
  Eye,
  File as FileIcon,
  FilePen,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  Info,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import {
  canEditDocument,
  expiryStatus,
  formatDateVi,
  formatFileSize,
  hrFileKind,
  type HrFileKind,
} from '../documentUtils'
import type { HrDocument } from '../types'

const KIND_STYLE: Record<HrFileKind, { icon: typeof FileText; tile: string; label: string }> = {
  pdf: {
    icon: FileText,
    tile: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300',
    label: 'PDF',
  },
  word: {
    icon: FileText,
    tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
    label: 'Word',
  },
  excel: {
    icon: FileSpreadsheet,
    tile: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    label: 'Excel',
  },
  image: {
    icon: ImageIcon,
    tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
    label: 'Ảnh',
  },
  editor: {
    icon: FilePen,
    tile: 'bg-[#006C49]/10 text-[#006C49] dark:bg-emerald-500/15 dark:text-emerald-300',
    label: 'Văn bản soạn trên hệ thống',
  },
  other: {
    icon: FileIcon,
    tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    label: 'File',
  },
}

export function DocumentFileIcon({ doc, className }: { doc: HrDocument; className?: string }) {
  const style = KIND_STYLE[hrFileKind(doc)]
  const Icon = style.icon
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-lg',
        style.tile,
        className
      )}
    >
      <Icon className="size-5" />
    </span>
  )
}

export function ExpiryPill({
  expiresOn,
  todayIso,
}: {
  expiresOn: string | null
  todayIso: string
}) {
  const status = expiryStatus(expiresOn, todayIso)
  if (!status) return null
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold',
        status.tone === 'expired'
          ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
          : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
      )}
    >
      {status.label}
    </span>
  )
}

export type HrDocumentRowActions = {
  /** Xem nội dung (chỉ đọc). */
  open: (doc: HrDocument) => void
  download: (doc: HrDocument) => void
  /** Mở bằng trình soạn thảo để sửa nội dung. */
  edit?: (doc: HrDocument) => void
  editInfo?: (doc: HrDocument) => void
  replaceFile?: (doc: HrDocument) => void
  remove?: (doc: HrDocument) => void
}

function metaParts(doc: HrDocument): string[] {
  const kind = hrFileKind(doc)
  const parts: string[] = []
  if (kind === 'editor') {
    parts.push(doc.hasFile ? 'Soạn trên hệ thống · có file gốc' : 'Soạn trên hệ thống')
  } else {
    parts.push([KIND_STYLE[kind].label, formatFileSize(doc.sizeBytes)].filter(Boolean).join(' · '))
  }
  if (doc.issuedOn) parts.push(`Ký ${formatDateVi(doc.issuedOn)}`)
  if (doc.expiresOn) parts.push(`Hết hạn ${formatDateVi(doc.expiresOn)}`)
  return parts
}

function updatedLine(doc: HrDocument): string {
  const who = doc.updatedBy?.name ?? doc.createdBy?.name
  const when = formatDateVi(doc.updatedAt.slice(0, 10))
  return who ? `Cập nhật ${when} · ${who}` : `Cập nhật ${when}`
}

const iconButtonClass =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'

export function HrDocumentRow({
  doc,
  actions,
  todayIso,
  canManage,
}: {
  doc: HrDocument
  actions: HrDocumentRowActions
  todayIso: string
  canManage: boolean
}) {
  const isEditorDoc = doc.kind === 'EDITOR'
  const manageItems = canManage && (actions.editInfo || actions.remove)
  return (
    <li className="group flex items-start gap-3 px-3 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 sm:px-4">
      <DocumentFileIcon doc={doc} />
      <button
        type="button"
        onClick={() => actions.open(doc)}
        className="min-w-0 flex-1 text-left focus-visible:outline-none"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#006C49] dark:text-slate-100 dark:group-hover:text-emerald-300">
            {doc.title}
          </span>
          <ExpiryPill expiresOn={doc.expiresOn} todayIso={todayIso} />
        </span>
        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
          {metaParts(doc).join(' · ')}
        </span>
        {doc.note ? (
          <span className="mt-1 line-clamp-2 block text-xs text-slate-600 dark:text-slate-300">
            {doc.note}
          </span>
        ) : null}
        <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">
          {updatedLine(doc)}
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          title="Xem"
          aria-label={`Xem ${doc.title}`}
          onClick={() => actions.open(doc)}
          className={iconButtonClass}
        >
          <Eye className="size-4" />
        </button>
        {canManage && actions.edit && canEditDocument(doc) ? (
          <button
            type="button"
            title="Chỉnh sửa"
            aria-label={`Chỉnh sửa ${doc.title}`}
            onClick={() => actions.edit?.(doc)}
            className={iconButtonClass}
          >
            <Pencil className="size-4" />
          </button>
        ) : null}
        <button
          type="button"
          title={isEditorDoc ? 'Tải về dạng Word (.docx)' : 'Tải về'}
          aria-label={`Tải ${doc.title}`}
          onClick={() => actions.download(doc)}
          className={iconButtonClass}
        >
          <Download className="size-4" />
        </button>
        {manageItems ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Thao tác khác với ${doc.title}`}
                className={iconButtonClass}
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {actions.editInfo ? (
                <DropdownMenuItem onSelect={() => actions.editInfo?.(doc)}>
                  <Info className="size-4" /> Sửa thông tin
                </DropdownMenuItem>
              ) : null}
              {!isEditorDoc && actions.replaceFile ? (
                <DropdownMenuItem onSelect={() => actions.replaceFile?.(doc)}>
                  <Upload className="size-4" /> Thay file
                </DropdownMenuItem>
              ) : null}
              {isEditorDoc && doc.hasFile ? (
                <DropdownMenuItem onSelect={() => actions.download({ ...doc, kind: 'FILE' })}>
                  <Download className="size-4" /> Tải file gốc
                </DropdownMenuItem>
              ) : null}
              {actions.remove ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-600 focus:text-red-700 dark:text-red-400"
                    onSelect={() => actions.remove?.(doc)}
                  >
                    <Trash2 className="size-4" /> Xoá
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </li>
  )
}

/** Nút "Thêm" của một đầu mục: tải file lên hoặc soạn văn bản. */
export function AddDocumentMenu({
  onUpload,
  onCompose,
  label = 'Thêm',
  className,
}: {
  onUpload: () => void
  onCompose: () => void
  label?: string
  className?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#006C49] transition-colors hover:bg-[#006C49]/10 dark:text-emerald-400 dark:hover:bg-emerald-500/10',
            className
          )}
        >
          <Plus className="size-4" /> {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onSelect={onUpload}>
          <Upload className="size-4" /> Tải file lên
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCompose}>
          <FilePen className="size-4" /> Soạn văn bản
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function HrDocumentList({
  documents,
  actions,
  todayIso,
  canManage,
  empty,
}: {
  documents: HrDocument[]
  actions: HrDocumentRowActions
  todayIso: string
  canManage: boolean
  empty: ReactNode
}) {
  if (!documents.length) {
    return <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">{empty}</p>
  }
  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {documents.map((doc) => (
        <HrDocumentRow
          key={doc.id}
          doc={doc}
          actions={actions}
          todayIso={todayIso}
          canManage={canManage}
        />
      ))}
    </ul>
  )
}
