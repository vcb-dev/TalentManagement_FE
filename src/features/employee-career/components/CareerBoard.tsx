import { getRouteApi } from '@tanstack/react-router'
import { BadgeCheck, Loader2, ScanSearch, Search, UserSearch } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { StarEmblem } from '@/components/icons/StarEmblem'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { BRAND_BTN_SOLID } from '@/components/shared/brandButtonStyles'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PaginationCardStepper } from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { positionDisplayName, selectablePositions } from '@/features/hr-admin/employeePosition'
import { useEmployeePositions } from '@/features/hr-admin/employeePositionHooks'
import { useCultureClasses, useEmployees, useScanPromotions } from '@/features/hr-admin/hooks'
import { teamPositionOptions } from '@/features/hr-admin/teamPositionOptions'
import type { EmployeeFilters } from '@/features/hr-admin/types'
import { useHrOrgSelectOptions } from '@/features/hr-admin/useHrOrgTree'
import { usePermission } from '@/hooks/usePermission'
import { LEVEL_LABELS, LEVELS, STARS_PER_LEVEL } from '@/lib/constants'
import { formatViDateTime } from '@/lib/date'
import { cn } from '@/lib/utils'
import { CareerCard } from './CareerCard'

const route = getRouteApi('/_protected/manager/approvals')

const ALL = '__all'
const SEARCH_DELAY_MS = 320
const STAR_FILTERS = [0, 1, 2, 3, 4, 5, 6]
/** Số cột (theo bề rộng khung) luôn là ước của `PAGE_SIZE` nên trang đủ thẻ không bị hụt hàng cuối. */
const PAGE_SIZE = 24
const cardGridClass =
  'grid gap-4 @[36rem]:grid-cols-2 @[54rem]:grid-cols-3 @[72rem]:grid-cols-4 @[110rem]:grid-cols-6'

function QuickFilterButton({
  selected,
  className,
  ...props
}: React.ComponentProps<'button'> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40 disabled:pointer-events-none disabled:opacity-40',
        selected
          ? 'bg-button text-white'
          : 'text-muted-foreground hover:bg-button/10 hover:text-button',
        className
      )}
      {...props}
    />
  )
}

function FilterSelect({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string
  allLabel: string
  value: string | undefined
  options: Array<{ value: string; label: string }>
  onChange: (value: string | undefined) => void
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          'h-10 w-auto min-w-[8.5rem] flex-1 rounded-lg border border-border bg-card px-3 text-sm font-medium shadow-none hover:border-button/50 focus:ring-button/25 sm:w-48 sm:flex-none [&>span]:truncate [&>svg]:text-muted-foreground',
          value !== undefined && 'border-button/50 bg-button/5 text-button'
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-80">
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Trang "Cấp độ & sao": mỗi nhân sự đang làm việc một thẻ; người có `career.level.edit` sửa tại chỗ. */
export function CareerBoard() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { canId } = usePermission()
  const canEdit = canId('career.level.edit')
  const { departments, teamsByDept, allTeams } = useHrOrgSelectOptions()
  const { data: positionCatalog } = useEmployeePositions()
  const { data: cultureClasses } = useCultureClasses()
  const positionOptions = selectablePositions(positionCatalog).map((p) => ({
    value: p.id,
    label: p.name,
  }))
  const cultureClassOptions = [
    { value: 'none', label: 'Chưa học lớp văn hoá' },
    ...(cultureClasses ?? []).map((c) => ({ value: c.id, label: c.name })),
  ]

  const applySearch = (patch: Partial<typeof search>, replace = false) =>
    void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace })

  const [draftText, setDraftText] = useState(search.q ?? '')
  const searchTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(searchTimer.current), [])
  // Chỉ điều hướng khi người dùng gõ, không đặt trong effect: AppShell dựng lại trang ngay khi URL
  // đổi, effect chạy lúc đó sẽ kéo người dùng về lại màn này thay vì sang màn vừa chọn.
  const changeSearchText = (text: string) => {
    setDraftText(text)
    window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(
      () => applySearch({ q: text.trim() || undefined }, true),
      SEARCH_DELAY_MS
    )
  }

  const filters = useMemo<EmployeeFilters>(
    () => ({
      page: search.page ?? 1,
      pageSize: PAGE_SIZE,
      status: 'active',
      search: search.q,
      level: search.level,
      star: search.star,
      pendingPromotion: search.pending ? 'only' : 'include',
      departmentId: search.departmentId,
      teamId: search.teamId,
      positionIds: search.positionId,
      teamPosition: search.teamPosition,
      cultureClassId: search.cultureClassId,
    }),
    [search]
  )
  const { data, isLoading, isError, isFetching, refetch } = useEmployees(filters)

  const levelCounts = data?.levelCounts
  const allCount = levelCounts && Object.values(levelCounts).reduce((sum, n) => sum + n, 0)
  const pendingCount = data?.pendingPromotionCount
  const starsDisabled =
    search.pending === true || (search.level !== undefined && STARS_PER_LEVEL[search.level] === 0)
  const teamOptions = search.departmentId ? (teamsByDept.get(search.departmentId) ?? []) : allTeams
  const hasFilter = Object.entries(search).some(([key, v]) => key !== 'page' && v !== undefined)
  const resetSearch = (next: typeof search) => {
    window.clearTimeout(searchTimer.current)
    setDraftText('')
    void navigate({ search: next })
  }
  const clearFilters = () => resetSearch({})

  const { mutate: scanPromotions, isPending: isScanning } = useScanPromotions()
  const scannedAt = data?.pendingPromotionScannedAt
  // Quét cả công ty nên mở danh sách chờ duyệt không kèm bộ lọc nào, số người khớp với thông báo.
  const scan = () => scanPromotions(undefined, { onSuccess: () => resetSearch({ pending: true }) })

  return (
    // pb-36: cuộn hết trang thì nút chuyển trang nằm trên trợ lý nổi ở góc phải, không bị che.
    <div className="@container flex flex-col gap-4 pb-36 text-sm text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Cấp độ & sao</h1>
          <p className="mt-1 text-muted-foreground">
            {search.pending
              ? `Nhân sự Tập sự đã đủ điều kiện lên Biết việc${canEdit ? '. Xem căn cứ trên thẻ rồi bấm Duyệt.' : ', đang chờ admin duyệt.'}`
              : canEdit
                ? 'Chọn cấp hoặc bấm vào sao trên thẻ của từng nhân sự, rồi bấm Lưu.'
                : 'Cấp độ và số sao hiện tại của nhân sự đang làm việc.'}
            {search.pending && scannedAt ? ` Quét gần nhất: ${formatViDateTime(scannedAt)}.` : null}
          </p>
        </div>
        {canEdit ? (
          <Button
            type="button"
            className={cn('h-10 min-h-0 gap-2 px-4 text-sm', BRAND_BTN_SOLID)}
            disabled={isScanning}
            onClick={scan}
          >
            {isScanning ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <ScanSearch className="size-4" aria-hidden />
            )}
            {isScanning ? 'Đang quét…' : 'Quét người đủ điều kiện'}
          </Button>
        ) : null}
      </header>

      <section
        aria-label="Bộ lọc"
        className="space-y-3 rounded-xl border border-border bg-card p-3"
      >
        <div className="flex gap-1 overflow-x-auto pb-1" role="group" aria-label="Lọc theo cấp độ">
          <QuickFilterButton
            selected={search.level === undefined && !search.pending}
            onClick={() => applySearch({ level: undefined, pending: undefined })}
          >
            Tất cả
            <span className="text-xs tabular-nums opacity-75">{allCount ?? '…'}</span>
          </QuickFilterButton>
          {LEVELS.map((level) => (
            <QuickFilterButton
              key={level}
              selected={search.level === level}
              onClick={() =>
                // Tập sự không tính sao: bỏ luôn lọc sao để không ra danh sách rỗng khó hiểu.
                applySearch({
                  level,
                  pending: undefined,
                  ...(STARS_PER_LEVEL[level] === 0 ? { star: undefined } : {}),
                })
              }
            >
              {LEVEL_LABELS[level]}
              <span className="text-xs tabular-nums opacity-75">
                {levelCounts ? levelCounts[level] : '…'}
              </span>
            </QuickFilterButton>
          ))}
          <QuickFilterButton
            selected={search.pending === true}
            className="ml-1"
            onClick={() => applySearch({ pending: true, level: undefined, star: undefined })}
          >
            <BadgeCheck className="size-4" aria-hidden />
            Chờ duyệt
            <span
              className={cn(
                'rounded-full px-1.5 text-xs tabular-nums',
                pendingCount && !search.pending
                  ? 'bg-amber-100 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'opacity-75'
              )}
            >
              {pendingCount ?? '…'}
            </span>
          </QuickFilterButton>
        </div>

        <div
          className="flex items-center gap-1 overflow-x-auto pb-1"
          role="group"
          aria-label="Lọc theo số sao"
        >
          <QuickFilterButton
            selected={search.star === undefined}
            disabled={starsDisabled}
            onClick={() => applySearch({ star: undefined })}
          >
            Mọi số sao
          </QuickFilterButton>
          {STAR_FILTERS.map((star) => (
            <QuickFilterButton
              key={star}
              selected={search.star === star}
              disabled={starsDisabled}
              aria-label={`${star} sao`}
              onClick={() => applySearch({ star })}
            >
              <span className="tabular-nums">{star}</span>
              <StarEmblem className="size-4" />
            </QuickFilterButton>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
          <div className="relative min-w-[14rem] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={draftText}
              onChange={(e) => changeSearchText(e.target.value)}
              placeholder="Tìm theo tên, email, mã nhân viên"
              aria-label="Tìm nhân sự"
              className="h-10 rounded-lg border border-border bg-background pl-9 text-sm shadow-none"
            />
          </div>
          <FilterSelect
            label="Phòng ban"
            allLabel="Tất cả phòng ban"
            value={search.departmentId}
            options={departments}
            onChange={(departmentId) => applySearch({ departmentId, teamId: undefined })}
          />
          <FilterSelect
            label="Team"
            allLabel="Tất cả team"
            value={search.teamId}
            options={teamOptions}
            onChange={(teamId) => applySearch({ teamId })}
          />
          <FilterSelect
            label="Chức danh"
            allLabel="Mọi chức danh"
            value={search.positionId}
            options={positionOptions}
            onChange={(positionId) => applySearch({ positionId })}
          />
          <FilterSelect
            label="Loại hợp đồng"
            allLabel="Mọi loại hợp đồng"
            value={search.teamPosition}
            options={teamPositionOptions}
            onChange={(teamPosition) => applySearch({ teamPosition })}
          />
          <FilterSelect
            label="Lớp văn hoá"
            allLabel="Mọi lớp văn hoá"
            value={search.cultureClassId}
            options={cultureClassOptions}
            onChange={(cultureClassId) => applySearch({ cultureClassId })}
          />
          {hasFilter ? (
            <Button
              type="button"
              variant="ghost"
              className="h-10 min-h-0 px-3 text-sm text-muted-foreground"
              onClick={clearFilters}
            >
              Xoá lọc
            </Button>
          ) : null}
        </div>
      </section>

      {isError ? (
        <ErrorState
          title="Chưa tải được danh sách nhân sự"
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : isLoading || !data ? (
        <div className={cardGridClass} role="status" aria-label="Đang tải danh sách nhân sự">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[15.5rem] rounded-xl" />
          ))}
        </div>
      ) : data.data.length === 0 ? (
        <EmptyState
          icon={<UserSearch className="size-6" aria-hidden />}
          title={search.pending ? 'Không có ai chờ duyệt' : 'Không có nhân sự phù hợp'}
          description={
            search.pending
              ? `${canEdit ? 'Bấm "Quét người đủ điều kiện" để tìm' : 'Danh sách có người sau khi admin quét'} nhân sự Tập sự đã học một lớp văn hoá, đạt bài thi văn hoá, đạt bài thi sản phẩm và đạt phản tư của hai quyển sách.`
              : 'Thử bỏ bớt bộ lọc hoặc tìm theo tên khác.'
          }
          action={
            hasFilter ? (
              <Button type="button" variant="outline" onClick={clearFilters}>
                Xoá lọc
              </Button>
            ) : undefined
          }
          className="rounded-xl border border-border bg-card"
        />
      ) : (
        <>
          <div className={cardGridClass}>
            {data.data.map((employee) => (
              <CareerCard
                key={employee.id}
                employee={employee}
                positionLabel={positionDisplayName(
                  employee.positionId,
                  positionCatalog,
                  employee.role
                )}
                canEdit={canEdit}
                showProof={search.pending === true}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Hiển thị {(data.page - 1) * PAGE_SIZE + 1}–
              {(data.page - 1) * PAGE_SIZE + data.data.length} trong {data.total} nhân sự
            </p>
            <PaginationCardStepper
              page={data.page}
              totalPages={data.totalPages}
              busy={isFetching}
              onPageChange={(page) => void navigate({ search: (prev) => ({ ...prev, page }) })}
            />
          </div>
        </>
      )}
    </div>
  )
}
