import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog/ConfirmDialog'
import { getApiErrorMessage } from '@/lib/axios'
import { hrFileKind } from '../documentUtils'
import { downloadEditorDocAsDocx, downloadStoredFile, openFileInNewTab } from '../fileActions'
import { useDeleteHrDocument } from '../hooks'
import type { HrDocument, HrDocumentCategoryWithDocs, HrDocumentOwner } from '../types'
import { DocumentEditorDialog, type EditorSession } from './DocumentEditorDialog'
import type { HrDocumentRowActions } from './DocumentParts'
import { SheetPreviewDialog } from './SheetPreviewDialog'
import { TemplatePickerDialog } from './TemplatePickerDialog'
import { UploadDocumentDialog, type UploadDialogMode } from './UploadDocumentDialog'

function reportError(fallback: string) {
  return (err: unknown) => {
    toast.error(getApiErrorMessage(err) || (err instanceof Error ? err.message : '') || fallback)
  }
}

/**
 * Bộ điều khiển dùng chung cho một nơi chứa tài liệu (hồ sơ một nhân sự, hồ sơ của tôi, kho tài liệu):
 * thao tác trên từng dòng + các hộp thoại tải lên / chọn mẫu / soạn thảo / xoá.
 */
export function useHrDocumentWorkspace({
  owner,
  categories,
  canManage,
}: {
  owner: HrDocumentOwner
  categories: HrDocumentCategoryWithDocs[]
  canManage: boolean
}): {
  actions: HrDocumentRowActions
  /** Mở hộp thoại tải file lên (chọn sẵn đầu mục nếu có). */
  upload: (categoryId?: string) => void
  /** Chọn mẫu rồi mở trình soạn thảo, văn bản lưu vào đầu mục này. */
  compose: (categoryId: string) => void
  dialogs: ReactNode
} {
  const [uploadMode, setUploadMode] = useState<UploadDialogMode | null>(null)
  const [composeCategoryId, setComposeCategoryId] = useState<string | null>(null)
  const [session, setSession] = useState<EditorSession | null>(null)
  const [sheetDoc, setSheetDoc] = useState<HrDocument | null>(null)
  const [pendingDelete, setPendingDelete] = useState<HrDocument | null>(null)
  const remove = useDeleteHrDocument(owner)

  const download = (doc: HrDocument) => {
    if (doc.kind === 'EDITOR') {
      void downloadEditorDocAsDocx(owner, doc).catch(reportError('Không tải được văn bản'))
    } else {
      void downloadStoredFile(owner, doc).catch(reportError('Không tải được file'))
    }
  }

  const actions: HrDocumentRowActions = {
    open: (doc) => {
      switch (hrFileKind(doc)) {
        case 'editor':
          return setSession({ kind: 'open', doc, mode: 'view' })
        case 'word':
          return setSession({ kind: 'convert', doc, mode: 'view' })
        case 'excel':
          return setSheetDoc(doc)
        case 'pdf':
        case 'image':
          return void openFileInNewTab(owner, doc).catch(reportError('Không mở được file'))
        default:
          return download(doc)
      }
    },
    download,
    ...(canManage
      ? {
          edit: (doc: HrDocument) =>
            setSession({ kind: doc.kind === 'EDITOR' ? 'open' : 'convert', doc, mode: 'edit' }),
          editInfo: (doc: HrDocument) => setUploadMode({ kind: 'edit', doc }),
          replaceFile: (doc: HrDocument) => setUploadMode({ kind: 'replace', doc }),
          remove: (doc: HrDocument) => setPendingDelete(doc),
        }
      : {}),
  }

  const dialogs = (
    <>
      {canManage ? (
        <>
          <UploadDocumentDialog
            owner={owner}
            mode={uploadMode}
            categories={categories}
            onOpenChange={(open) => {
              if (!open) setUploadMode(null)
            }}
          />
          <TemplatePickerDialog
            open={composeCategoryId !== null}
            onOpenChange={(open) => {
              if (!open) setComposeCategoryId(null)
            }}
            onPick={(template) => {
              if (composeCategoryId)
                setSession({ kind: 'new', categoryId: composeCategoryId, template })
              setComposeCategoryId(null)
            }}
          />
          <ConfirmDialog
            open={pendingDelete !== null}
            onOpenChange={(open) => {
              if (!open) setPendingDelete(null)
            }}
            title="Xoá tài liệu?"
            description={
              pendingDelete
                ? `“${pendingDelete.title}” sẽ bị xoá khỏi danh sách. Không hoàn tác được.`
                : undefined
            }
            confirmLabel="Xoá"
            cancelLabel="Huỷ"
            destructive
            onConfirm={() => {
              if (pendingDelete) remove.mutate(pendingDelete.id)
              setPendingDelete(null)
            }}
          />
        </>
      ) : null}
      {sheetDoc ? (
        <SheetPreviewDialog
          owner={owner}
          doc={sheetDoc}
          onDownload={() => download(sheetDoc)}
          onClose={() => setSheetDoc(null)}
        />
      ) : null}
      {session ? (
        <DocumentEditorDialog
          owner={owner}
          session={session}
          categories={categories}
          canManage={canManage}
          onClose={() => setSession(null)}
        />
      ) : null}
    </>
  )

  return {
    actions,
    upload: (categoryId) => setUploadMode({ kind: 'upload', categoryId }),
    compose: (categoryId) => setComposeCategoryId(categoryId),
    dialogs,
  }
}
