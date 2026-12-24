import { Link } from '@tanstack/react-router'
import { StarEmblem } from '@/components/icons/StarEmblem'
import type { OverviewSummary } from '@/features/dashboard/api'
import { usePermission } from '@/hooks/usePermission'
import { STARS_PER_LEVEL } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { ClassAgendaCard } from './ClassAgendaCard'
import {
  careerHeadline,
  formatCount,
  formatShare,
  LEVEL_LABEL,
  pct,
  periodLabel,
  type OverviewPeriod,
} from './overviewModel'
import {
  Meter,
  OverviewCard,
  OverviewMoreLink,
  SectionTitle,
  StatTile,
  type OverviewLink,
} from './OverviewParts'

type Career = OverviewSummary['career']
type LevelRow = Career['levels'][number]
/** Mở màn "Cấp độ & sao" đã lọc sẵn; không có quyền xem màn đó thì không có link. */
type BoardLink = (search: { level?: LevelRow['key']; star?: number }) => OverviewLink | undefined

const CHANGE_HINT =
  'So cấp và sao đầu kỳ với cuối kỳ của từng người đang làm việc: mỗi người tính một lần, sửa nhầm rồi sửa lại thì không tính.'

const STAR_COLUMNS = Array.from(
  { length: Math.max(...Object.values(STARS_PER_LEVEL)) + 1 },
  (_, n) => n
)

/** Ô số người của một mức sao: càng đông nền càng đậm, ô trống chỉ còn dấu chấm mờ. */
function StarCell({ count, max, link }: { count: number; max: number; link?: OverviewLink }) {
  if (count === 0) {
    return (
      <span
        className="flex h-9 items-center justify-center text-muted-foreground/50"
        title="0 người"
      >
        ·
      </span>
    )
  }
  const cls =
    'flex h-9 items-center justify-center rounded-md text-sm font-semibold tabular-nums text-foreground'
  const style = { background: `hsl(var(--button) / ${0.12 + 0.2 * (count / max)})` }
  if (!link) {
    return (
      <span className={cls} style={style}>
        {formatCount(count)}
      </span>
    )
  }
  return (
    <Link
      to={link.to}
      search={link.search}
      style={style}
      className={cn(
        cls,
        'transition-shadow hover:ring-1 hover:ring-button/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40'
      )}
    >
      {formatCount(count)}
    </Link>
  )
}

function LevelTable({ career, boardLink }: { career: Career; boardLink: BoardLink }) {
  const maxCount = Math.max(1, ...career.levels.map((l) => l.count))
  const maxStarCount = Math.max(1, ...career.levels.flatMap((l) => l.stars))
  return (
    <div className="-mx-4 flex-1 overflow-x-auto sm:-mx-5">
      <table className="h-full w-full min-w-[40rem] text-left text-sm">
        <thead>
          <tr className="border-b border-border/80 text-xs text-muted-foreground">
            <th scope="col" className="px-4 pb-2 font-medium sm:px-5">
              Cấp độ
            </th>
            <th scope="col" className="w-40 px-3 pb-2 font-medium">
              Số người
            </th>
            {STAR_COLUMNS.map((n) => (
              <th
                key={n}
                scope="col"
                className="w-12 px-0.5 pb-2 font-medium last:w-[4.25rem] last:pr-5"
              >
                <span className="flex items-center justify-center gap-1">
                  <span className="tabular-nums">{n}</span>
                  <StarEmblem className="size-3.5" alt="sao" />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {career.levels.map((level, i) => {
            const link = level.count > 0 ? boardLink({ level: level.key }) : undefined
            const label = (
              <>
                <span className="mr-1.5 text-xs font-normal text-muted-foreground">
                  Cấp {i + 1}
                </span>
                {LEVEL_LABEL[level.key]}
              </>
            )
            return (
              <tr key={level.key} className="border-b border-border/50 last:border-0">
                <th scope="row" className="whitespace-nowrap px-4 py-2 font-medium sm:px-5">
                  {link ? (
                    <Link
                      to={link.to}
                      search={link.search}
                      className="rounded underline-offset-4 hover:text-button hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-button/40"
                    >
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </th>
                <td className="px-3 py-2">
                  <p className="flex items-baseline gap-1.5">
                    <span className="font-semibold tabular-nums">{formatCount(level.count)}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatShare(level.count, career.total)}
                    </span>
                  </p>
                  <div className="mt-1 h-1.5 rounded-full bg-muted/70">
                    {level.count > 0 ? (
                      <div
                        className="h-full rounded-full bg-button"
                        style={{ width: `${Math.max(3, (level.count / maxCount) * 100)}%` }}
                      />
                    ) : null}
                  </div>
                </td>
                {level.stars.length === 0 ? (
                  <td
                    colSpan={STAR_COLUMNS.length}
                    className="px-0.5 py-2 text-center text-xs text-muted-foreground"
                  >
                    Chưa tính sao
                  </td>
                ) : (
                  STAR_COLUMNS.map((n) => (
                    <td key={n} className="px-0.5 py-2 last:pr-5">
                      <StarCell
                        count={level.stars[n] ?? 0}
                        max={maxStarCount}
                        link={boardLink({ level: level.key, star: n })}
                      />
                    </td>
                  ))
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Thống kê cấp độ & sao của người đang làm việc, cạnh lịch học & thi sắp tới. */
export function CareerOverviewSection({
  career,
  agenda,
  period,
  today,
}: {
  career: Career
  agenda: OverviewSummary['agenda']
  period: OverviewPeriod
  today: string
}) {
  const { canId } = usePermission()
  const canOpenBoard = canId('manager.approvals') || canId('career.level.edit')
  const boardLink: BoardLink = (search) =>
    canOpenBoard ? { to: '/manager/approvals', search } : undefined
  const label = periodLabel(period)
  const { aboveEntry, withStars, totalStars } = careerHeadline(career.levels)

  return (
    <section className="space-y-3" aria-labelledby="overview-career">
      <SectionTitle
        id="overview-career"
        title="Cấp độ & sao"
        meta={`${formatCount(career.total)} người đang làm việc, tính tại hôm nay · thay đổi theo kỳ ${label}`}
        action={
          canOpenBoard ? (
            <OverviewMoreLink link={{ to: '/manager/approvals' }}>
              Xem từng nhân sự
            </OverviewMoreLink>
          ) : null
        }
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              label="Từ Biết việc trở lên"
              value={formatCount(aboveEntry)}
              sub={`${formatShare(aboveEntry, career.total)} người đang làm việc`}
              footer={
                <Meter
                  // Có người thì vạch luôn thấy được, dù làm tròn ra 0%.
                  value={aboveEntry > 0 ? Math.max(1, pct(aboveEntry, career.total) ?? 0) : 0}
                  label="Tỷ lệ từ Biết việc trở lên"
                />
              }
            />
            <StatTile
              label="Đang có sao"
              value={formatCount(withStars)}
              sub={totalStars > 0 ? `Tổng ${formatCount(totalStars)} sao` : 'Chưa ai đạt sao nào'}
            />
            <StatTile
              label={`Lên cấp · ${label}`}
              hint={CHANGE_HINT}
              value={formatCount(career.levelUps)}
              sub={`${formatCount(career.starUps)} người thêm sao`}
            />
          </div>
          <OverviewCard
            className="flex-1"
            title="Phân bố cấp độ & sao"
            meta={
              canOpenBoard
                ? 'Số người ở từng cấp và từng mức sao · bấm vào số để mở danh sách'
                : 'Số người ở từng cấp và từng mức sao'
            }
          >
            <LevelTable career={career} boardLink={boardLink} />
          </OverviewCard>
        </div>
        <ClassAgendaCard agenda={agenda} today={today} />
      </div>
    </section>
  )
}
