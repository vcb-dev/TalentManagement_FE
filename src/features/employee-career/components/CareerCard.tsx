import { Link } from '@tanstack/react-router'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { StarEmblem } from '@/components/icons/StarEmblem'
import { BRAND_BTN_SOLID } from '@/components/shared/brandButtonStyles'
import { EmployeeAvatar } from '@/components/shared/EmployeeAvatar'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { EmployeeEntity } from '@/features/hr-admin/api'
import {
  employeePortraitUrl,
  employeeTeamsDisplay,
} from '@/features/hr-admin/components/HrEmployeeList/employeeListUtils'
import { useSetEmployeeCareer } from '@/features/hr-admin/hooks'
import type { EmployeeCareerPlacement } from '@/features/hr-admin/types'
import { LEVEL_LABELS, LEVELS, STARS_PER_LEVEL, type LevelCode } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { careerText, sameCareer, withLevel, withStar } from '../careerDraft'

function LevelTrack({ level }: { level: LevelCode }) {
  const reached = LEVELS.indexOf(level)
  return (
    <div className="flex gap-1" aria-hidden>
      {LEVELS.map((l, i) => (
        <span
          key={l}
          className={cn(
            'h-1.5 flex-1 rounded-full transition-colors duration-200',
            i <= reached ? 'bg-button' : 'bg-muted'
          )}
        />
      ))}
    </div>
  )
}

function StarRow({
  placement,
  disabled,
  onPick,
}: {
  placement: EmployeeCareerPlacement
  disabled?: boolean
  /** Không truyền = chỉ xem. */
  onPick?: (star: number) => void
}) {
  const max = STARS_PER_LEVEL[placement.level]
  if (max === 0) {
    return (
      <p className="flex h-9 items-center text-xs text-muted-foreground">Tập sự chưa tính sao</p>
    )
  }
  const stars = Array.from({ length: max }, (_, i) => i + 1)
  const emblem = (n: number) => (
    <StarEmblem variant={n <= placement.stars ? 'filled' : 'empty'} className="size-6" />
  )
  return (
    <div className="flex h-9 items-center justify-between gap-2">
      <div
        className="-ml-1.5 flex"
        role={onPick ? 'group' : 'img'}
        aria-label={`${placement.stars} trên ${max} sao`}
      >
        {stars.map((n) =>
          onPick ? (
            <button
              key={n}
              type="button"
              disabled={disabled}
              aria-label={placement.stars === n ? `Bớt sao ${n}` : `Đặt ${n} sao`}
              aria-pressed={n <= placement.stars}
              onClick={() => onPick(n)}
              className="inline-flex size-9 items-center justify-center rounded-lg transition-[background-color,transform] duration-150 hover:bg-amber-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40 active:scale-90 disabled:pointer-events-none dark:hover:bg-amber-500/15"
            >
              {emblem(n)}
            </button>
          ) : (
            <span key={n} className="inline-flex size-9 items-center justify-center">
              {emblem(n)}
            </span>
          )
        )}
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
        {placement.stars}/{max}
      </span>
    </div>
  )
}

export interface CareerCardProps {
  employee: EmployeeEntity
  positionLabel: string
  canEdit: boolean
}

export function CareerCard({ employee, positionLabel, canEdit }: CareerCardProps) {
  const saved: EmployeeCareerPlacement = {
    level: employee.currentLevel,
    stars: employee.currentStar,
  }
  const [draft, setDraft] = useState<EmployeeCareerPlacement | null>(null)
  const { mutateAsync, isPending } = useSetEmployeeCareer()
  const shown = draft ?? saved
  const isDirty = draft !== null && !sameCareer(draft, saved)

  const save = async () => {
    if (!draft) return
    try {
      await mutateAsync({ id: employee.id, name: employee.name, placement: draft })
      setDraft(null)
    } catch {
      // Hook đã báo lỗi; giữ nguyên lựa chọn để bấm lưu lại.
    }
  }

  const code = employee.employeeIdentifier?.trim()
  const teams = employeeTeamsDisplay(employee)
  const place = teams === 'Không có' ? (employee.departmentName ?? 'Chưa phân team') : teams

  return (
    <article
      aria-label={employee.name}
      className={cn(
        'flex min-w-0 flex-col rounded-xl border bg-card p-4 pb-2.5 transition-colors duration-200',
        isDirty ? 'border-button ring-1 ring-button/30' : 'border-border'
      )}
    >
      <div className="flex items-center gap-3">
        <EmployeeAvatar
          name={employee.name}
          photoUrl={employeePortraitUrl(employee.avatarUrl)}
          fallbackClassName="bg-button/10 text-button"
          className="size-12 rounded-xl text-sm shadow-none ring-0"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground" title={employee.name}>
            {employee.name}
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {code ? `${code} · ${positionLabel}` : positionLabel}
          </p>
          <p className="truncate text-xs text-muted-foreground" title={place}>
            {place}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <LevelTrack level={shown.level} />
        {canEdit ? (
          <Select
            value={shown.level}
            disabled={isPending}
            onValueChange={(level) => setDraft(withLevel(saved, level as LevelCode))}
          >
            <SelectTrigger
              aria-label={`Cấp độ của ${employee.name}`}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold shadow-none hover:border-button/50 focus:ring-button/25 [&>svg]:text-muted-foreground"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEVELS.map((l, i) => (
                <SelectItem key={l} value={l}>
                  Cấp {i + 1} · {LEVEL_LABELS[l]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="text-sm font-semibold text-foreground">
            Cấp {LEVELS.indexOf(shown.level) + 1} · {LEVEL_LABELS[shown.level]}
          </p>
        )}
        <StarRow
          placement={shown}
          disabled={isPending}
          onPick={canEdit ? (star) => setDraft(withStar(shown, star)) : undefined}
        />
      </div>

      {/* Chân thẻ luôn cao như nhau: bấm sửa không làm cả hàng thẻ xê dịch. */}
      <div className="mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-border/70 pt-3">
        {isDirty ? (
          <>
            <p className="min-w-0 text-xs leading-snug text-muted-foreground" aria-live="polite">
              {careerText(saved)}
              <ArrowRight className="mx-1 inline size-3" aria-label="thành" />
              <span className="font-semibold text-button">{careerText(shown)}</span>
            </p>
            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 min-h-0 px-2.5 text-xs"
                disabled={isPending}
                onClick={() => setDraft(null)}
              >
                Huỷ
              </Button>
              <Button
                type="button"
                size="sm"
                className={cn('h-8 min-h-0 min-w-14 px-3 text-xs', BRAND_BTN_SOLID)}
                disabled={isPending}
                onClick={() => void save()}
              >
                {isPending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-label="Đang lưu" />
                ) : (
                  'Lưu'
                )}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="min-w-0 truncate text-xs text-muted-foreground">
              {employee.teamPosition ?? 'Chưa có loại hợp đồng'}
            </p>
            <Link
              to="/hr-admin/$employeeId"
              params={{ employeeId: employee.id }}
              className="shrink-0 rounded text-xs font-semibold text-button hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40"
            >
              Xem hồ sơ
            </Link>
          </>
        )}
      </div>
    </article>
  )
}
