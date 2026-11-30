import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Camera, Lock, Pencil, RefreshCw, Star, TriangleAlert, type LucideIcon } from 'lucide-react'
import { EmployeeAvatar } from '@/components/shared/EmployeeAvatar'
import { BRAND_BTN_SOLID, BRAND_TEXT } from '@/components/shared/brandButtonStyles'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ProfileTabId } from './profileLayoutConfig'

export const profileCardClass =
  'rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900'

export const profileNeutralButtonClass =
  'h-9 min-h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-none hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'

export const profileBrandButtonClass = cn('h-9 min-h-9 rounded-lg px-4 text-sm', BRAND_BTN_SOLID)

export const profileLinkButtonClass = cn(
  'inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium hover:bg-[#006C49]/10 disabled:opacity-60 dark:hover:bg-emerald-500/10',
  BRAND_TEXT
)

const tonePillClass = {
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  info: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
} as const

const toneDotClass = {
  success: 'bg-emerald-500',
  info: 'bg-sky-500',
  warning: 'bg-amber-500',
  neutral: 'bg-slate-400',
} as const

export type ProfileTone = keyof typeof tonePillClass

export function ProfilePill({
  tone = 'neutral',
  dot = false,
  children,
  className,
}: {
  tone?: ProfileTone
  dot?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold',
        tonePillClass[tone],
        className
      )}
    >
      {dot ? (
        <span className={cn('size-1.5 rounded-full', toneDotClass[tone])} aria-hidden />
      ) : null}
      {children}
    </span>
  )
}

export function ProfilePageFrame({
  header,
  rail,
  notice,
  toolbar,
  contentKey,
  children,
  ...rest
}: {
  header: ReactNode
  rail: ReactNode
  notice?: ReactNode
  toolbar?: ReactNode
  contentKey?: string
  children: ReactNode
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>) {
  const rootRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0
    const root = rootRef.current
    const anchor = anchorRef.current
    if (root && anchor && root.scrollTop > anchor.offsetTop) root.scrollTop = anchor.offsetTop
  }, [contentKey])

  return (
    <div
      {...rest}
      ref={rootRef}
      className="relative h-full overflow-y-auto bg-slate-50 text-slate-900 lg:overflow-hidden dark:bg-slate-950 dark:text-slate-100"
    >
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-4 pb-8 pt-4 md:px-5 lg:h-full lg:pb-4">
        {header}
        <div className="flex flex-col gap-5 lg:min-h-0 lg:flex-1 lg:flex-row">
          <aside
            aria-label="Tóm tắt nhân sự"
            className="flex w-full shrink-0 flex-col gap-4 lg:min-h-0 lg:w-[340px] lg:overflow-y-auto xl:w-[360px] lg:[scrollbar-width:thin]"
          >
            {rail}
          </aside>
          <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
            {notice ? <div className="mb-4">{notice}</div> : null}
            <div ref={anchorRef} aria-hidden />
            {toolbar ? (
              <div className="sticky top-0 z-20 -mx-4 mb-4 bg-slate-50 px-4 md:-mx-5 md:px-5 lg:static lg:mx-0 lg:px-0 dark:bg-slate-950">
                {toolbar}
              </div>
            ) : null}
            <div
              ref={contentRef}
              className="space-y-4 lg:-mx-1 lg:-mt-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-1 lg:pb-1 lg:pt-1"
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ProfilePageHeader({
  breadcrumb,
  title,
  description,
  actions,
}: {
  breadcrumb?: ReactNode
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      {breadcrumb ? (
        <div className="min-w-0">
          <h1 className="sr-only">{title}</h1>
          <nav
            aria-label="Đường dẫn"
            className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400"
          >
            {breadcrumb}
          </nav>
        </div>
      ) : (
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h1>
          {description ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p>
          ) : null}
        </div>
      )}
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export type ProfileFact = {
  icon: LucideIcon
  label: string
  value: ReactNode
  sub?: string
  truncate?: boolean
  tallOnly?: boolean
}

const TALL_ONLY_CLASS = '[@media(min-width:64rem)_and_(max-height:859px)]:hidden'

export type ProfileMissingItem = { key: string; label: string; onClick: () => void }

function SummaryAvatar({
  name,
  photoUrl,
  onUpload,
  uploading,
  disabled,
}: {
  name: string
  photoUrl?: string
  onUpload?: (file: File) => void
  uploading?: boolean
  disabled?: boolean
}) {
  const inputId = useId()
  return (
    <div className="relative size-16 shrink-0 lg:size-20 [@media(min-width:64rem)_and_(min-height:1000px)]:size-24">
      <EmployeeAvatar
        name={name}
        photoUrl={photoUrl}
        className="size-16 rounded-2xl shadow-none ring-0 lg:size-20 [@media(min-width:64rem)_and_(min-height:1000px)]:size-24"
        fallbackClassName="bg-[#006C49]/10 text-xl text-[#005236] lg:text-2xl dark:bg-emerald-500/15 dark:text-emerald-300"
      />
      {uploading ? (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
          <RefreshCw className="size-6 animate-spin text-white" aria-hidden />
        </div>
      ) : null}
      {onUpload ? (
        <>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            disabled={uploading || disabled}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onUpload(f)
              e.target.value = ''
            }}
          />
          <label
            htmlFor={inputId}
            className={cn(
              'absolute -bottom-2 -right-2 flex size-8 cursor-pointer items-center justify-center rounded-full border-[3px] border-white bg-[#006C49] text-white transition-colors hover:bg-[#00583B] dark:border-slate-900',
              (uploading || disabled) && 'pointer-events-none opacity-50'
            )}
            aria-label="Đổi ảnh đại diện"
            title="Đổi ảnh đại diện"
          >
            <Camera className="size-4" aria-hidden />
          </label>
        </>
      ) : null}
    </div>
  )
}

export function ProfileSummaryRail({
  name,
  subtitle,
  photoUrl,
  onUploadPhoto,
  photoUploading,
  photoUploadDisabled,
  badges,
  facts,
  level,
  completeness,
}: {
  name: string
  subtitle?: string
  photoUrl?: string
  onUploadPhoto?: (file: File) => void
  photoUploading?: boolean
  photoUploadDisabled?: boolean
  badges: Array<{ label: string; tone: ProfileTone; dot?: boolean }>
  facts: ProfileFact[]
  level?: { title: string; stars?: number; maxStars?: number } | null
  completeness: { done: number; total: number }
}) {
  const pct = completeness.total ? Math.round((completeness.done / completeness.total) * 100) : 100
  const complete = completeness.done >= completeness.total
  return (
    <section className={cn(profileCardClass, 'flex flex-col gap-4 p-4 sm:p-5 lg:flex-1')}>
      <div className="flex items-center gap-4 text-left lg:flex-col lg:gap-2.5 lg:text-center">
        <SummaryAvatar
          name={name}
          photoUrl={photoUrl}
          onUpload={onUploadPhoto}
          uploading={photoUploading}
          disabled={photoUploadDisabled}
        />
        <div className="flex min-w-0 flex-col gap-2 lg:items-center">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {name}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
            ) : null}
          </div>
          {badges.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 lg:justify-center">
              {badges.map((b) => (
                <ProfilePill key={b.label} tone={b.tone} dot={b.dot}>
                  {b.label}
                </ProfilePill>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <dl className="hidden space-y-2 border-t border-slate-100 pt-4 text-sm lg:block dark:border-slate-800 [@media(min-height:900px)_and_(max-height:999px)]:space-y-3 [@media(min-height:1000px)]:space-y-4">
        {facts.map((f) => (
          <div
            key={f.label}
            className={cn('flex justify-between gap-3', f.tallOnly && TALL_ONLY_CLASS)}
          >
            <dt className="flex shrink-0 items-center gap-2 text-slate-500 dark:text-slate-400">
              <f.icon className="size-4" aria-hidden />
              {f.label}
            </dt>
            <dd
              className={cn(
                'min-w-0 text-right font-medium text-slate-900 dark:text-slate-100',
                f.truncate ? 'truncate' : '[overflow-wrap:anywhere]'
              )}
              title={f.truncate && typeof f.value === 'string' ? f.value : undefined}
            >
              {f.value === '' || f.value == null ? (
                <span className="font-normal text-slate-400">—</span>
              ) : (
                f.value
              )}
              {f.sub ? (
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                  {f.sub}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 lg:mt-auto dark:border-slate-800">
        {level ? (
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400">Cấp độ</div>
            <div className="truncate text-sm font-semibold">{level.title}</div>
            {level.stars != null && level.maxStars ? (
              <div
                role="img"
                aria-label={`${level.stars} trên ${level.maxStars} sao`}
                className="mt-1 flex gap-0.5"
              >
                {Array.from({ length: level.maxStars }, (_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      'size-3',
                      i < (level.stars ?? 0)
                        ? 'fill-amber-500 text-amber-500'
                        : 'fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700'
                    )}
                    aria-hidden
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div />
        )}
        <div className="min-w-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">Hồ sơ bắt buộc</div>
          <div
            className={cn(
              'text-sm font-semibold tabular-nums',
              complete ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-900'
            )}
          >
            {complete ? 'Đã đủ' : `${completeness.done}/${completeness.total} mục`}
          </div>
          <div
            role="progressbar"
            aria-label="Mức độ hoàn thiện hồ sơ"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <div className="h-full rounded-full bg-[#006C49]" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    </section>
  )
}

export function ProfileTabBar({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: ProfileTabId; label: string; missing?: number }>
  value: ProfileTabId
  onChange: (tab: ProfileTabId) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="Các phần của hồ sơ"
      className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_0_#e2e8f0] [scrollbar-width:none] dark:shadow-[inset_0_-1px_0_0_#1e293b] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((t) => {
        const selected = t.id === value
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(t.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-3 text-sm transition-colors',
              selected
                ? 'border-[#006C49] font-semibold text-[#006C49] dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            )}
          >
            {t.label}
            {t.missing ? (
              <span
                aria-label={`Thiếu ${t.missing} mục`}
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
              >
                {t.missing}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function ProfileCard({
  title,
  description,
  action,
  children,
  className,
  ...rest
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
} & Omit<React.HTMLAttributes<HTMLElement>, 'title' | 'children'>) {
  return (
    <section {...rest} className={cn(profileCardClass, 'px-4 py-4 sm:px-6 sm:py-5', className)}>
      <header className="mb-3 flex min-h-9 items-start justify-between gap-3">
        <div className="min-w-0 flex-1 pt-1.5">
          <h3 className="text-[15px] font-semibold leading-tight text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          {description ? (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      {children}
    </section>
  )
}

export type ProfileFieldItem = {
  key: string
  label: string
  value?: ReactNode
  empty: boolean
  display?: ReactNode
  editor?: ReactNode
  wide?: boolean
  lock?: 'hr' | 'auto'
  required?: boolean
  multiline?: boolean
}

const LOCK_LABEL = { hr: 'Do HR quản lý', auto: 'Hệ thống tự tính' } as const

export function ProfileItemLabel({
  children,
  lock,
}: {
  children: ReactNode
  lock?: 'hr' | 'auto'
}) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
      {children}
      {lock ? (
        <Lock className="size-3" role="img" aria-label={LOCK_LABEL[lock]}>
          <title>{LOCK_LABEL[lock]}</title>
        </Lock>
      ) : null}
    </div>
  )
}

function breakableValue(value: ReactNode): ReactNode {
  if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(value)) return value
  const at = value.indexOf('@')
  return (
    <>
      {value.slice(0, at + 1)}
      <wbr />
      {value.slice(at + 1)}
    </>
  )
}

function ProfileReadItem({ item }: { item: ProfileFieldItem }) {
  if (item.display) return <>{item.display}</>
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ProfileItemLabel lock={item.lock}>{item.label}</ProfileItemLabel>
      {item.empty ? (
        item.required ? (
          <div className="flex items-center gap-1.5 text-sm text-amber-700 dark:text-amber-300">
            <span className="size-1.5 rounded-full bg-amber-500" aria-hidden />
            Chưa cập nhật
          </div>
        ) : (
          <div className="text-sm text-slate-400 dark:text-slate-500">Chưa cập nhật</div>
        )
      ) : (
        <div
          className={cn(
            'text-sm font-medium text-slate-900 break-words dark:text-slate-100',
            item.multiline && 'whitespace-pre-line'
          )}
        >
          {breakableValue(item.value)}
        </div>
      )}
    </div>
  )
}

export function ProfileSectionCard({
  title,
  items,
  editing,
  saving = false,
  editDisabled = false,
  onEdit,
  onCancel,
  onSave,
  note,
  lockedHint = 'Do HR quản lý',
}: {
  title: string
  items: ProfileFieldItem[]
  editing: boolean
  saving?: boolean
  editDisabled?: boolean
  onEdit: () => void
  onCancel: () => void
  onSave: () => void
  note?: ReactNode
  lockedHint?: string
}) {
  if (items.length === 0) return null
  const hasEditor = items.some((i) => i.editor)
  const missing = items.filter((i) => i.required && i.empty).length

  return (
    <section
      aria-label={title}
      className={cn(
        profileCardClass,
        'flex flex-col gap-4 px-4 py-4 transition-shadow sm:px-6 sm:py-5',
        editing && 'border-[#006C49]/50 ring-4 ring-[#006C49]/10 dark:border-emerald-500/50'
      )}
    >
      <header className="flex min-h-9 items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {missing > 0 && !editing ? (
            <ProfilePill tone="warning">Thiếu {missing}</ProfilePill>
          ) : null}
          {editing ? (
            <span className="inline-flex h-6 items-center rounded-full bg-[#006C49]/10 px-2.5 text-xs font-semibold text-[#006C49] dark:bg-emerald-500/15 dark:text-emerald-300">
              Đang chỉnh sửa
            </span>
          ) : null}
        </div>
        {!editing && hasEditor ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={profileNeutralButtonClass}
            disabled={editDisabled}
            onClick={onEdit}
          >
            <Pencil className="size-3.5" aria-hidden />
            Sửa
          </Button>
        ) : null}
        {!hasEditor ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="size-3.5" aria-hidden />
            {lockedHint}
          </span>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <div key={item.key} className={cn('min-w-0', item.wide && 'sm:col-span-2 xl:col-span-3')}>
            {editing && item.editor ? item.editor : <ProfileReadItem item={item} />}
          </div>
        ))}
      </div>

      {editing ? (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {note ?? 'Chỉ lưu các thay đổi trong mục này.'}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className={profileNeutralButtonClass}
              disabled={saving}
              onClick={onCancel}
            >
              Huỷ
            </Button>
            <Button
              type="button"
              className={profileBrandButtonClass}
              disabled={saving}
              onClick={onSave}
            >
              {saving ? <RefreshCw className="size-4 animate-spin" aria-hidden /> : null}
              {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
            </Button>
          </div>
        </footer>
      ) : null}
    </section>
  )
}

export function ProfileMissingBanner({
  missing,
  hint,
}: {
  missing: ProfileMissingItem[]
  hint?: string
}) {
  if (missing.length === 0) return null
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-500/30 dark:bg-amber-500/10"
    >
      <TriangleAlert className="size-4 shrink-0 text-amber-600" aria-hidden />
      <p className="text-sm text-amber-900 dark:text-amber-100">
        <span className="font-semibold">Còn thiếu {missing.length} mục bắt buộc</span>
        {hint ? <span className="text-amber-800 dark:text-amber-200"> · {hint}</span> : null}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {missing.map((m) => (
          <li key={m.key}>
            <button
              type="button"
              onClick={m.onClick}
              className="min-h-7 rounded-full border border-amber-300 bg-white px-2.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-transparent dark:text-amber-200"
            >
              {m.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
