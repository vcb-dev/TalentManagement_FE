import { FilePen, Loader2, RefreshCw, Upload } from 'lucide-react'
import { BRAND_BTN_SOLID } from '@/components/shared/brandButtonStyles'
import { profileCardClass } from '@/features/profile/components/ProfileLayout'
import { cn } from '@/lib/utils'
import { expiryStatus, todayVnIso } from '../documentUtils'
import { useHrDocuments } from '../hooks'
import type { HrDocumentOwner } from '../types'
import { AddDocumentMenu, HrDocumentList } from './DocumentParts'
import { useHrDocumentWorkspace } from './useHrDocumentWorkspace'

const toolbarButton =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Tab "Hồ sơ hành chính" trong hồ sơ nhân sự: các đầu mục (hợp đồng, cam kết, quyết định…) và
 * giấy tờ trong từng đầu mục. `canManage` = HR / admin được thêm, sửa, xoá; nhân sự tự xem thì chỉ đọc.
 */
export function EmployeeDocumentsPanel({
  owner,
  canManage,
}: {
  owner: Extract<HrDocumentOwner, { kind: 'employee' | 'self' }>
  canManage: boolean
}) {
  const { data, isLoading, isError, refetch, isFetching } = useHrDocuments(owner)
  const categories = data ?? []
  const workspace = useHrDocumentWorkspace({ owner, categories, canManage })
  const todayIso = todayVnIso()

  if (isLoading) {
    return (
      <section
        className={cn(profileCardClass, 'flex items-center gap-3 px-6 py-8 text-sm text-slate-500')}
      >
        <Loader2 className="size-4 animate-spin text-[#006C49]" aria-hidden /> Đang tải giấy tờ…
      </section>
    )
  }
  if (isError) {
    return (
      <section
        className={cn(profileCardClass, 'flex flex-wrap items-center gap-3 px-6 py-6 text-sm')}
      >
        <span className="text-red-700 dark:text-red-300">Không tải được danh sách giấy tờ.</span>
        <button
          type="button"
          className={toolbarButton}
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={cn('size-4', isFetching && 'animate-spin')} /> Thử lại
        </button>
      </section>
    )
  }

  const documents = categories.flatMap((c) => c.documents)
  const expired = documents.filter(
    (d) => expiryStatus(d.expiresOn, todayIso)?.tone === 'expired'
  ).length
  const expiringSoon = documents.filter(
    (d) => expiryStatus(d.expiresOn, todayIso)?.tone === 'soon'
  ).length
  const firstCategoryId = categories[0]?.id

  return (
    <>
      <section
        className={cn(
          profileCardClass,
          'flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6'
        )}
      >
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Hồ sơ hành chính
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {documents.length ? `${documents.length} giấy tờ` : 'Chưa có giấy tờ nào'}
            {expired ? (
              <span className="font-medium text-red-700 dark:text-red-300">
                {' '}
                · {expired} đã hết hạn
              </span>
            ) : null}
            {expiringSoon ? (
              <span className="font-medium text-amber-700 dark:text-amber-300">
                {' '}
                · {expiringSoon} sắp hết hạn
              </span>
            ) : null}
            {canManage
              ? null
              : ' · Cần bổ sung hoặc điều chỉnh, liên hệ phòng Hành chính – Nhân sự.'}
          </p>
        </div>
        {canManage && firstCategoryId ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={toolbarButton}
              onClick={() => workspace.compose(firstCategoryId)}
            >
              <FilePen className="size-4" /> Soạn văn bản
            </button>
            <button
              type="button"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold',
                BRAND_BTN_SOLID
              )}
              onClick={() => workspace.upload()}
            >
              <Upload className="size-4" /> Tải file lên
            </button>
          </div>
        ) : null}
      </section>

      {categories.map((category) => (
        <section key={category.id} className={cn(profileCardClass, 'overflow-hidden')}>
          <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-6">
            <div className="min-w-0 pt-1">
              <h4 className="flex items-center gap-2 text-[15px] font-semibold leading-tight text-slate-900 dark:text-slate-100">
                {category.name}
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {category.documents.length}
                </span>
              </h4>
              {category.description ? (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {category.description}
                </p>
              ) : null}
            </div>
            {canManage ? (
              <AddDocumentMenu
                onUpload={() => workspace.upload(category.id)}
                onCompose={() => workspace.compose(category.id)}
              />
            ) : null}
          </header>
          <div className="sm:px-2">
            <HrDocumentList
              documents={category.documents}
              actions={workspace.actions}
              todayIso={todayIso}
              canManage={canManage}
              empty="Chưa có giấy tờ."
            />
          </div>
        </section>
      ))}

      {workspace.dialogs}
    </>
  )
}
