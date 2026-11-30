import { Link } from '@tanstack/react-router'
import { ArrowRight, Mail, MoreHorizontal, Phone, Star, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { EmployeeEntity } from '@/features/hr-admin/api'
import { positionDisplayName } from '@/features/hr-admin/employeePosition'
import { useEmployeePositions } from '@/features/hr-admin/employeePositionHooks'
import {
  ProfilePill,
  formatTenure,
  type ProfileTone,
} from '@/features/profile/components/ProfileLayout'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmployeeAvatar } from '@/components/shared/EmployeeAvatar'
import {
  employeePortraitUrl,
  levelPillText,
  employeeDeptDisplay,
  employeeTeamsDisplay,
  statusLabelVi,
} from './employeeListUtils'

const STATUS_TONE: Record<EmployeeEntity['status'], ProfileTone> = {
  ACTIVE: 'success',
  PROBATION: 'warning',
  RESERVED: 'warning',
  TRANSFERRED: 'info',
  INACTIVE: 'neutral',
}

function fmtDateTime(value: string | null | undefined): string {
  if (!value?.trim()) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('vi-VN')
}

function fmtDate(value: string | null | undefined): string {
  if (!value?.trim()) return ''
  const v = value.trim()
  // Ho tro du lieu cu dang Unix timestamp (seconds/ms) de tranh hien thi so tho.
  if (/^\d{10,13}$/.test(v)) {
    const raw = Number(v)
    if (!Number.isNaN(raw)) {
      const ts = v.length === 10 ? raw * 1000 : raw
      const d = new Date(ts)
      if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('vi-VN')
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return new Date(`${v}T12:00:00`).toLocaleDateString('vi-VN')
  }
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return v
  return d.toLocaleDateString('vi-VN')
}

function FactRow({ label, children }: { label: string; children: ReactNode }) {
  const empty = children === '' || children == null
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-slate-900 [overflow-wrap:anywhere] dark:text-slate-100">
        {empty ? <span className="font-normal text-slate-400">—</span> : children}
      </dd>
    </div>
  )
}

export interface EmployeeDetailSheetProps {
  employee: EmployeeEntity | null
  onClose: () => void
  onDeactivate: (id: string) => void
  onReactivate?: (id: string) => void
  canDeactivate?: boolean
  canReactivate?: boolean
}

export function EmployeeDetailSheet({
  employee,
  onClose,
  onDeactivate,
  onReactivate,
  canDeactivate = true,
  canReactivate = true,
}: EmployeeDetailSheetProps) {
  const { data: positionCatalog } = useEmployeePositions()
  if (!employee) return null

  const portraitUrl = employeePortraitUrl(employee.avatarUrl)
  const positionLabel = positionDisplayName(employee.positionId, positionCatalog, employee.role)
  const startDate = fmtDate(employee.startDate)
  const tenure = formatTenure(employee.startDate)
  const phone = employee.phone?.trim() ?? ''
  const isInactive = employee.status === 'INACTIVE'
  const showReactivate = isInactive && !!onReactivate && canReactivate
  const showDeactivate = !isInactive && canDeactivate

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 top-16 z-30 cursor-default bg-slate-950/20 backdrop-blur-[1px] motion-safe:animate-[employee-detail-backdrop-in_0.2s_ease-out_both] dark:bg-black/45"
        onClick={onClose}
        aria-label="Đóng chi tiết nhân sự"
      />
      <aside
        aria-label="Chi tiết nhân sự"
        className="fixed bottom-0 right-0 top-16 z-40 flex w-[min(100vw,420px)] min-w-[280px] flex-shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-[-24px_0_60px_-28px_rgba(15,23,42,0.45)] motion-safe:animate-[employee-detail-slide-in_0.28s_cubic-bezier(0.22,1,0.36,1)_both] dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 py-3.5 pl-6 pr-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Chi tiết nhân sự
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 min-h-10 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X className="size-5" strokeWidth={2} />
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6 text-sm">
          <div className="flex items-center gap-4">
            <EmployeeAvatar
              name={employee.name}
              photoUrl={portraitUrl}
              className="size-16 rounded-2xl shadow-none ring-0"
              fallbackClassName="bg-[#006C49]/10 text-xl text-[#005236] dark:bg-emerald-500/15 dark:text-emerald-300"
            />
            <div className="min-w-0 space-y-1.5">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {employee.name}
                </h3>
                <p className="text-slate-600 dark:text-slate-400">{positionLabel}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <ProfilePill tone={STATUS_TONE[employee.status]} dot>
                  {statusLabelVi(employee.status)}
                </ProfilePill>
                <ProfilePill tone="warning">
                  <Star className="size-3 fill-current" aria-hidden />
                  {levelPillText(employee.currentLevel)} · {employee.currentStar}/6
                </ProfilePill>
              </div>
            </div>
          </div>

          {phone || employee.email ? (
            <div className="grid grid-cols-2 gap-2">
              {phone ? (
                <a
                  href={`tel:${phone.replace(/\s+/g, '')}`}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  <Phone className="size-4" aria-hidden />
                  Gọi điện
                </a>
              ) : null}
              {employee.email ? (
                <a
                  href={`mailto:${employee.email}`}
                  className={cn(
                    'flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900',
                    !phone && 'col-span-2'
                  )}
                >
                  <Mail className="size-4" aria-hidden />
                  Gửi email
                </a>
              ) : null}
            </div>
          ) : null}

          <section aria-label="Công việc">
            <h4 className="mb-3 text-[13px] font-semibold text-slate-700 dark:text-slate-300">
              Công việc
            </h4>
            <dl className="space-y-2.5">
              <FactRow label="Mã nhân viên">
                <span className="tabular-nums">{employee.employeeCodePrimary?.trim() ?? ''}</span>
              </FactRow>
              <FactRow label="Mã định danh">{employee.employeeIdentifier?.trim() ?? ''}</FactRow>
              <FactRow label="Phòng ban">{employeeDeptDisplay(employee)}</FactRow>
              <FactRow label="Nhóm">{employeeTeamsDisplay(employee)}</FactRow>
              <FactRow label="Vào làm">
                {startDate ? (
                  <>
                    {startDate}
                    {tenure ? (
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {' '}
                        · {tenure}
                      </span>
                    ) : null}
                  </>
                ) : (
                  ''
                )}
              </FactRow>
            </dl>
          </section>

          <section
            aria-label="Liên hệ"
            className="border-t border-slate-100 pt-5 dark:border-slate-800"
          >
            <h4 className="mb-3 text-[13px] font-semibold text-slate-700 dark:text-slate-300">
              Liên hệ
            </h4>
            <dl className="space-y-2.5">
              <FactRow label="Điện thoại">
                <span className="tabular-nums">{phone}</span>
              </FactRow>
              <FactRow label="Email">{employee.email ?? ''}</FactRow>
              <FactRow label="Ngày sinh">{fmtDate(employee.birthDate)}</FactRow>
            </dl>
          </section>

          <p className="border-t border-slate-100 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Cập nhật hồ sơ lần cuối: {fmtDateTime(employee.updatedAt)}
          </p>
        </div>

        <div className="flex shrink-0 gap-2 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <Link
            to="/hr-admin/$employeeId"
            params={{ employeeId: employee.id }}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#006C49] text-sm font-semibold text-white transition-colors hover:bg-[#00583B]"
          >
            Xem hồ sơ đầy đủ
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          {showReactivate || showDeactivate ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11 min-h-11 rounded-lg border-slate-300 bg-white text-slate-700 shadow-none hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  aria-label="Thao tác khác"
                >
                  <MoreHorizontal className="size-5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="top">
                {showReactivate ? (
                  <DropdownMenuItem onSelect={() => onReactivate?.(employee.id)}>
                    Kích hoạt lại
                  </DropdownMenuItem>
                ) : null}
                {showDeactivate ? (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => onDeactivate(employee.id)}
                  >
                    Hủy hoạt động
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </aside>
    </>
  )
}
