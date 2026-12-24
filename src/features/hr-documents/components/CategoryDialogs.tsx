import { useState, type ReactNode } from 'react'
import { FolderPlus, Loader2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog/ConfirmDialog'
import { FormDialog } from '@/components/shared/FormDialog/FormDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  useDeleteHrDocumentCategory,
  useReorderHrDocumentCategories,
  useSaveHrDocumentCategory,
} from '../hooks'
import type { HrDocumentScope } from '../types'

/** Đầu mục tối giản dùng cho màn quản lý (từ danh sách kèm tài liệu hoặc danh sách đếm). */
export type ManagedCategory = {
  id: string
  name: string
  description: string | null
  documentCount: number
}

const NOUN: Record<HrDocumentScope, { one: string; doc: string }> = {
  EMPLOYEE: { one: 'đầu mục', doc: 'giấy tờ' },
  LIBRARY: { one: 'mục', doc: 'tài liệu' },
}

function CategoryFormDialog({
  scope,
  target,
  onClose,
  onSaved,
}: {
  scope: HrDocumentScope
  /** `null` = đóng; `'new'` = thêm mới. */
  target: ManagedCategory | 'new' | null
  onClose: () => void
  onSaved?: (id: string) => void
}) {
  const save = useSaveHrDocumentCategory(scope)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const editing = target && target !== 'new' ? target : null
  const noun = NOUN[scope].one

  // Mở hộp thoại / đổi đầu mục đang sửa → nạp lại form (cập nhật state ngay khi render, không cần effect).
  const [loadedTarget, setLoadedTarget] = useState(target)
  if (target !== loadedTarget) {
    setLoadedTarget(target)
    if (target) {
      setName(target === 'new' ? '' : target.name)
      setDescription(target === 'new' ? '' : (target.description ?? ''))
    }
  }

  const trimmed = name.trim()
  const submit = () => {
    if (!trimmed || save.isPending) return
    save.mutate(
      { id: editing?.id, input: { name: trimmed, description: description.trim() || null } },
      {
        onSuccess: (saved) => {
          onSaved?.(saved.id)
          onClose()
        },
      }
    )
  }

  const nameId = `hr-category-name-${scope}`
  const descriptionId = `hr-category-description-${scope}`
  return (
    <FormDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose()
      }}
      icon={<FolderPlus className="size-5" aria-hidden />}
      title={editing ? `Sửa ${noun}` : `Thêm ${noun}`}
      description={
        scope === 'EMPLOYEE'
          ? 'Đầu mục áp dụng cho hồ sơ của mọi nhân sự.'
          : 'Mục chứa tài liệu dùng chung trong kho tài liệu hành chính.'
      }
      className="max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            Huỷ
          </Button>
          <Button
            type="button"
            className="gap-2 font-semibold"
            onClick={submit}
            disabled={!trimmed || save.isPending}
          >
            {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {editing ? 'Lưu' : `Thêm ${noun}`}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={nameId}>Tên {noun}</Label>
          <Input
            id={nameId}
            value={name}
            maxLength={120}
            autoComplete="off"
            placeholder={
              scope === 'EMPLOYEE' ? 'Ví dụ: Hợp đồng lao động' : 'Ví dụ: Biểu mẫu hành chính'
            }
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
            }}
            className="h-11 rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={descriptionId}>
            Mô tả <span className="font-normal text-muted-foreground">(không bắt buộc)</span>
          </Label>
          <Textarea
            id={descriptionId}
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Hiện dưới tên, giúp người xem biết mục này chứa gì"
          />
        </div>
      </div>
    </FormDialog>
  )
}

/**
 * Thêm / sửa / đổi thứ tự / xoá đầu mục của một phạm vi. Trả về các thao tác + hộp thoại cần render.
 * Xoá chỉ được khi đầu mục không còn tài liệu (BE cũng chặn).
 */
export function useCategoryManager({
  scope,
  categories,
  onCreated,
  onDeleted,
}: {
  scope: HrDocumentScope
  categories: ManagedCategory[]
  onCreated?: (id: string) => void
  onDeleted?: (id: string) => void
}): {
  add: () => void
  edit: (category: ManagedCategory) => void
  move: (category: ManagedCategory, direction: -1 | 1) => void
  remove: (category: ManagedCategory) => void
  reordering: boolean
  dialogs: ReactNode
} {
  const [formTarget, setFormTarget] = useState<ManagedCategory | 'new' | null>(null)
  const [pendingDelete, setPendingDelete] = useState<ManagedCategory | null>(null)
  const reorder = useReorderHrDocumentCategories(scope)
  const del = useDeleteHrDocumentCategory()
  const noun = NOUN[scope]

  const move = (category: ManagedCategory, direction: -1 | 1) => {
    const ids = categories.map((c) => c.id)
    const from = ids.indexOf(category.id)
    const to = from + direction
    if (from < 0 || to < 0 || to >= ids.length || reorder.isPending) return
    ;[ids[from], ids[to]] = [ids[to]!, ids[from]!]
    reorder.mutate(ids)
  }

  const dialogs = (
    <>
      <CategoryFormDialog
        scope={scope}
        target={formTarget}
        onClose={() => setFormTarget(null)}
        onSaved={(id) => {
          if (formTarget === 'new') onCreated?.(id)
        }}
      />
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={`Xoá ${noun.one} “${pendingDelete?.name ?? ''}”?`}
        description={`${noun.one[0]!.toUpperCase()}${noun.one.slice(1)} đang trống. Xoá xong không hoàn tác được.`}
        confirmLabel="Xoá"
        cancelLabel="Huỷ"
        destructive
        onConfirm={() => {
          const target = pendingDelete
          setPendingDelete(null)
          if (target) del.mutate(target.id, { onSuccess: () => onDeleted?.(target.id) })
        }}
      />
    </>
  )

  return {
    add: () => setFormTarget('new'),
    edit: (category) => setFormTarget(category),
    move,
    remove: (category) => setPendingDelete(category),
    reordering: reorder.isPending,
    dialogs,
  }
}
