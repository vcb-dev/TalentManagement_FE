import type { OverviewSummary } from '@/features/dashboard/api'
import { usePermission } from '@/hooks/usePermission'
import { ClassAgendaCard } from './ClassAgendaCard'
import { OverviewDonut } from './OverviewDonut'
import {
  careerHeadline,
  formatCount,
  formatShare,
  levelParts,
  pct,
  periodLabel,
  starBoardSearch,
  starParts,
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

/** Hai biểu đồ tròn: mọi người theo cấp độ, và người ở các cấp có tính sao theo số sao đang giữ. */
function CareerDonuts({ career, boardLink }: { career: Career; boardLink: BoardLink }) {
  const { levels, total } = career
  const starTotal = levels.reduce((sum, l) => sum + (l.stars.length > 0 ? l.count : 0), 0)
  return (
    <div className="grid flex-1 gap-x-10 gap-y-6 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <h4 className="text-xs font-medium text-muted-foreground">Theo cấp độ</h4>
        <OverviewDonut
          parts={levelParts(levels)}
          total={total}
          label="Phân bố cấp độ"
          centerValue={formatCount(total)}
          centerCaption="người"
          showEmpty
          linkFor={(p) => boardLink({ level: p.key as LevelRow['key'] })}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-4 border-t border-border/70 pt-6 sm:border-t-0 sm:pt-0">
        <h4 className="text-xs font-medium text-muted-foreground">
          Theo số sao · từ Biết việc trở lên
        </h4>
        <OverviewDonut
          parts={starParts(levels)}
          total={starTotal}
          label="Phân bố số sao"
          centerValue={formatCount(starTotal)}
          centerCaption="người"
          showEmpty
          linkFor={(p) => {
            const search = starBoardSearch(levels, Number(p.key))
            return search ? boardLink(search) : undefined
          }}
        />
      </div>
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
                ? 'Người đang làm việc · bấm vào từng dòng để mở danh sách'
                : 'Người đang làm việc'
            }
          >
            <CareerDonuts career={career} boardLink={boardLink} />
          </OverviewCard>
        </div>
        <ClassAgendaCard agenda={agenda} today={today} />
      </div>
    </section>
  )
}
