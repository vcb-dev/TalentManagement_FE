import { ArrowRight } from 'lucide-react'
import { formatUserDateForReadonlyDisplay } from '@/features/profile/profileDateUtils'
import type { MeUserSelf } from '@/features/profile/userSelf.types'
import { ProfileCard, profileLinkButtonClass } from './ProfileLayout'
import { ageFromBirthDate } from './profileLayoutConfig'

function Value({ value }: { value: string | null | undefined }) {
  const v = value?.trim()
  return v ? (
    <>{v}</>
  ) : (
    <span className="font-normal text-slate-400 dark:text-slate-500">Chưa cập nhật</span>
  )
}

export function ProfilePersonalSummaryCard({
  u,
  onViewAll,
}: {
  u: MeUserSelf
  onViewAll: () => void
}) {
  const birth = formatUserDateForReadonlyDisplay(u.birthDate)
  const age = ageFromBirthDate(u.birthDate)
  return (
    <ProfileCard
      title="Thông tin cá nhân"
      action={
        <button type="button" className={profileLinkButtonClass} onClick={onViewAll}>
          Xem đầy đủ
          <ArrowRight className="size-3.5" aria-hidden />
        </button>
      }
    >
      <div className="@container">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm @2xl:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Ngày sinh</dt>
            <dd className="mt-1 font-medium">
              <Value value={birth} />
              {birth && age != null ? (
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  · {age} tuổi
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Giới tính</dt>
            <dd className="mt-1 font-medium">
              <Value value={u.gender} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Quê quán</dt>
            <dd className="mt-1 font-medium">
              <Value value={u.hometownDetail} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Trình độ</dt>
            <dd className="mt-1 font-medium">
              <Value value={u.educationLevel} />
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-slate-500 dark:text-slate-400">Liên hệ khẩn cấp</dt>
            <dd className="mt-1 whitespace-pre-line font-medium">
              <Value value={u.emergencyContact1} />
            </dd>
          </div>
        </dl>
      </div>
    </ProfileCard>
  )
}
