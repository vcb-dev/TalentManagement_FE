import { useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  FilePen,
  FolderOpen,
  FolderPlus,
  Library,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react'
import { ActionMenu, type ActionMenuItem } from '@/components/shared/ActionMenu'
import { BRAND_BTN_SOLID } from '@/components/shared/brandButtonStyles'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { cn } from '@/lib/utils'
import { matchesDocumentSearch, todayVnIso } from '../documentUtils'
import { useHrDocumentCategories, useHrDocuments } from '../hooks'
import type { HrDocumentOwner, HrDocumentScope } from '../types'
import { useCategoryManager, type ManagedCategory } from './CategoryDialogs'
import { HrDocumentList } from './DocumentParts'
import { useHrDocumentWorkspace } from './useHrDocumentWorkspace'

export type HrDocumentsAdminTab = 'library' | 'employee-categories'

const LIBRARY_OWNER: HrDocumentOwner = { kind: 'library' }

const cardClass =
  'rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900'

const outlineButton =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'

const solidButton = cn(
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold disabled:opacity-60',
  BRAND_BTN_SOLID
)

const countPill =
  'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums'

const TABS: Array<{ id: HrDocumentsAdminTab; label: string; icon: typeof Library }> = [
  { id: 'library', label: 'Kho tài liệu', icon: Library },
  { id: 'employee-categories', label: 'Đầu mục hồ sơ nhân sự', icon: UserRound },
]

export function HrDocumentsAdminScreen({
  tab,
  onTabChange,
}: {
  tab: HrDocumentsAdminTab
  onTabChange: (tab: HrDocumentsAdminTab) => void
}) {
  return (
    <div className="flex flex-col gap-4 pb-8">
      <PageHeader
        title="Tài liệu hành chính"
        description="Kho văn bản, quy chế, biểu mẫu dùng chung và các đầu mục giấy tờ trong hồ sơ nhân sự. Tải file lên hoặc soạn văn bản ngay trên hệ thống."
        variant="flat"
      />
      <div
        role="tablist"
        aria-label="Tài liệu hành chính"
        className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_0_#e2e8f0] [scrollbar-width:none] dark:shadow-[inset_0_-1px_0_0_#1e293b] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((t) => {
          const selected = t.id === tab
          const Icon = t.icon
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(t.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-3 text-sm transition-colors',
                selected
                  ? 'border-[#006C49] font-semibold text-[#006C49] dark:border-emerald-400 dark:text-emerald-400'
                  : 'border-transparent font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t.label}
            </button>
          )
        })}
      </div>
      {tab === 'library' ? <LibraryTab /> : <EmployeeCategoriesTab />}
    </div>
  )
}

function categoryMenuItems({
  category,
  index,
  count,
  scope,
  disabled,
  onMove,
  onEdit,
  onDelete,
}: {
  category: ManagedCategory
  index: number
  count: number
  scope: HrDocumentScope
  disabled: boolean
  onMove: (direction: -1 | 1) => void
  onEdit: () => void
  onDelete: () => void
}): ActionMenuItem[] {
  const hasDocs = category.documentCount > 0
  const docNoun = scope === 'EMPLOYEE' ? 'giấy tờ' : 'tài liệu'
  return [
    { label: 'Sửa tên, mô tả', icon: <Pencil className="size-4" />, onClick: onEdit },
    ...(count > 1
      ? [
          {
            label: 'Đưa lên trên',
            icon: <ChevronUp className="size-4" />,
            onClick: () => onMove(-1),
            disabled: disabled || index === 0,
            separator: true,
          },
          {
            label: 'Đưa xuống dưới',
            icon: <ChevronDown className="size-4" />,
            onClick: () => onMove(1),
            disabled: disabled || index === count - 1,
          },
        ]
      : []),
    {
      label: hasDocs ? `Xoá (còn ${category.documentCount} ${docNoun})` : 'Xoá',
      icon: <Trash2 className="size-4" />,
      onClick: onDelete,
      variant: 'destructive',
      disabled: hasDocs,
      separator: true,
    },
  ]
}

function LoadError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <div className={cn(cardClass, 'flex flex-wrap items-center gap-3 px-6 py-6 text-sm')}>
      <span className="text-red-700 dark:text-red-300">Không tải được dữ liệu.</span>
      <button type="button" className={outlineButton} onClick={onRetry} disabled={retrying}>
        <RefreshCw className={cn('size-4', retrying && 'animate-spin')} /> Thử lại
      </button>
    </div>
  )
}

function Loading() {
  return (
    <div className={cn(cardClass, 'flex items-center gap-3 px-6 py-8 text-sm text-slate-500')}>
      <Loader2 className="size-4 animate-spin text-[#006C49]" aria-hidden /> Đang tải…
    </div>
  )
}

// ── Kho tài liệu ────────────────────────────────────────────────────────────

function LibraryTab() {
  const { data, isLoading, isError, refetch, isFetching } = useHrDocuments(LIBRARY_OWNER)
  const categories = data ?? []
  const [selectedId, setSelectedId] = useState<string | 'all'>('all')
  const [query, setQuery] = useState('')
  const workspace = useHrDocumentWorkspace({ owner: LIBRARY_OWNER, categories, canManage: true })
  const managed: ManagedCategory[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    documentCount: c.documents.length,
  }))
  const manager = useCategoryManager({
    scope: 'LIBRARY',
    categories: managed,
    onCreated: setSelectedId,
    onDeleted: (id) => setSelectedId((current) => (current === id ? 'all' : current)),
  })
  const todayIso = todayVnIso()

  if (isLoading) return <Loading />
  if (isError) return <LoadError onRetry={() => void refetch()} retrying={isFetching} />

  const selected = categories.find((c) => c.id === selectedId) ?? null
  const total = categories.reduce((n, c) => n + c.documents.length, 0)
  const shown = (selected ? [selected] : categories)
    .map((c) => ({ ...c, documents: c.documents.filter((d) => matchesDocumentSearch(d, query)) }))
    .filter((c) => selected || c.documents.length > 0)
  const shownCount = shown.reduce((n, c) => n + c.documents.length, 0)
  const targetCategoryId = selected?.id ?? categories[0]?.id

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <nav aria-label="Mục tài liệu" className={cn(cardClass, 'overflow-hidden')}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mục</h2>
          <button
            type="button"
            onClick={manager.add}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm font-medium text-[#006C49] hover:bg-[#006C49]/10 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
          >
            <FolderPlus className="size-4" aria-hidden /> Thêm mục
          </button>
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-1.5 lg:max-h-[calc(100dvh-280px)]">
          <li>
            <CategoryNavButton
              label="Tất cả tài liệu"
              count={total}
              selected={selectedId === 'all' || !selected}
              onClick={() => setSelectedId('all')}
            />
          </li>
          {managed.map((category, index) => (
            <li key={category.id} className="group/cat relative">
              <CategoryNavButton
                label={category.name}
                count={category.documentCount}
                selected={selected?.id === category.id}
                onClick={() => setSelectedId(category.id)}
                withMenuSpace
              />
              <div className="absolute right-1 top-1/2 -translate-y-1/2">
                <ActionMenu
                  triggerLabel={`Thao tác với mục ${category.name}`}
                  items={categoryMenuItems({
                    category,
                    index,
                    count: managed.length,
                    scope: 'LIBRARY',
                    disabled: manager.reordering,
                    onMove: (d) => manager.move(category, d),
                    onEdit: () => manager.edit(category),
                    onDelete: () => manager.remove(category),
                  })}
                />
              </div>
            </li>
          ))}
        </ul>
      </nav>

      <section className={cn(cardClass, 'min-w-0 overflow-hidden')}>
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              {selected?.name ?? 'Tất cả tài liệu'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {selected?.description ||
                (selected
                  ? `${selected.documents.length} tài liệu`
                  : `${total} tài liệu trong ${categories.length} mục`)}
            </p>
          </div>
          {targetCategoryId ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={outlineButton}
                onClick={() => workspace.compose(targetCategoryId)}
              >
                <FilePen className="size-4" aria-hidden /> Soạn văn bản
              </button>
              <button
                type="button"
                className={solidButton}
                onClick={() => workspace.upload(selected?.id)}
              >
                <Upload className="size-4" aria-hidden /> Tải file lên
              </button>
            </div>
          ) : null}
        </header>

        {categories.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="size-6" />}
            title="Chưa có mục nào"
            description="Tạo mục (vd. Nội quy, Biểu mẫu) rồi tải file lên hoặc soạn văn bản vào mục đó."
            action={
              <button type="button" className={solidButton} onClick={manager.add}>
                <Plus className="size-4" aria-hidden /> Thêm mục
              </button>
            }
          />
        ) : (
          <>
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
              <label className="relative block max-w-md">
                <span className="sr-only">Tìm tài liệu</span>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                  aria-hidden
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm theo tên, tên file, ghi chú…"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm outline-none focus:border-[#006C49] focus:ring-2 focus:ring-[#006C49]/15 dark:border-slate-700 dark:bg-slate-950 [&::-webkit-search-cancel-button]:hidden"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Xoá từ khoá"
                    onClick={() => setQuery('')}
                    className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
              </label>
              {query ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                  {shownCount ? `${shownCount} kết quả` : 'Không có tài liệu khớp từ khoá'}
                </p>
              ) : null}
            </div>

            {shown.length === 0 ? (
              <EmptyState
                icon={<FolderOpen className="size-6" />}
                title={query ? 'Không tìm thấy tài liệu' : 'Kho chưa có tài liệu'}
                description={
                  query
                    ? 'Thử từ khoá khác hoặc chọn “Tất cả tài liệu”.'
                    : 'Tải file lên hoặc soạn văn bản mới.'
                }
              />
            ) : selected ? (
              <div className="sm:px-1">
                <HrDocumentList
                  documents={shown[0]?.documents ?? []}
                  actions={workspace.actions}
                  todayIso={todayIso}
                  canManage
                  empty={
                    query
                      ? 'Không có tài liệu khớp từ khoá trong mục này.'
                      : 'Mục này chưa có tài liệu.'
                  }
                />
              </div>
            ) : (
              shown.map((category) => (
                <div
                  key={category.id}
                  className="border-b border-slate-100 last:border-b-0 dark:border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(category.id)}
                    className="flex w-full items-center gap-2 bg-slate-50/70 px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 hover:text-[#006C49] dark:bg-slate-800/40 dark:text-slate-400 dark:hover:text-emerald-300 sm:px-5"
                  >
                    {category.name}
                    <span
                      className={cn(
                        countPill,
                        'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                      )}
                    >
                      {category.documents.length}
                    </span>
                  </button>
                  <div className="sm:px-1">
                    <HrDocumentList
                      documents={category.documents}
                      actions={workspace.actions}
                      todayIso={todayIso}
                      canManage
                      empty=""
                    />
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </section>

      {workspace.dialogs}
      {manager.dialogs}
    </div>
  )
}

function CategoryNavButton({
  label,
  count,
  selected,
  onClick,
  withMenuSpace,
}: {
  label: string
  count: number
  selected: boolean
  onClick: () => void
  withMenuSpace?: boolean
}) {
  return (
    <button
      type="button"
      aria-current={selected ? 'true' : undefined}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
        withMenuSpace && 'pr-11',
        selected
          ? 'bg-[#006C49]/10 font-semibold text-[#006C49] dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'
      )}
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span
        className={cn(
          countPill,
          selected
            ? 'bg-[#006C49] text-white dark:bg-emerald-500 dark:text-slate-950'
            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
        )}
      >
        {count}
      </span>
    </button>
  )
}

// ── Đầu mục hồ sơ nhân sự ──────────────────────────────────────────────────

function EmployeeCategoriesTab() {
  const { data, isLoading, isError, refetch, isFetching } = useHrDocumentCategories('EMPLOYEE')
  const categories: ManagedCategory[] = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    documentCount: c.documentCount,
  }))
  const manager = useCategoryManager({ scope: 'EMPLOYEE', categories })

  if (isLoading) return <Loading />
  if (isError) return <LoadError onRetry={() => void refetch()} retrying={isFetching} />

  return (
    <section className={cn(cardClass, 'max-w-4xl overflow-hidden')}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Đầu mục giấy tờ trong hồ sơ nhân sự
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Áp dụng cho hồ sơ của mọi nhân sự. HR thêm giấy tờ cho từng người ở tab “Hồ sơ hành
            chính” trong hồ sơ nhân sự; thứ tự ở đây là thứ tự hiển thị.
          </p>
        </div>
        <button type="button" className={solidButton} onClick={manager.add}>
          <Plus className="size-4" aria-hidden /> Thêm đầu mục
        </button>
      </header>
      {categories.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="size-6" />}
          title="Chưa có đầu mục"
          description="Thêm đầu mục như Hợp đồng lao động, Quyết định… để HR tải giấy tờ vào hồ sơ nhân sự."
        />
      ) : (
        <ol className="divide-y divide-slate-100 dark:divide-slate-800">
          {categories.map((category, index) => (
            <li key={category.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
              <span
                aria-hidden
                className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {category.name}
                </p>
                {category.description ? (
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                    {category.description}
                  </p>
                ) : null}
              </div>
              <span className="mt-1 shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {category.documentCount ? `${category.documentCount} giấy tờ` : 'Chưa có giấy tờ'}
              </span>
              <ActionMenu
                triggerLabel={`Thao tác với đầu mục ${category.name}`}
                items={categoryMenuItems({
                  category,
                  index,
                  count: categories.length,
                  scope: 'EMPLOYEE',
                  disabled: manager.reordering,
                  onMove: (d) => manager.move(category, d),
                  onEdit: () => manager.edit(category),
                  onDelete: () => manager.remove(category),
                })}
              />
            </li>
          ))}
        </ol>
      )}
      {manager.dialogs}
    </section>
  )
}
