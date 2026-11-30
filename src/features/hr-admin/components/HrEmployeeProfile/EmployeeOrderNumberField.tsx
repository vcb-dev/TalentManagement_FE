import {
  EMPLOYEE_ORDER_NUMBER_RULE,
  employeeOrderNumberHint,
} from '@/features/hr-admin/employeeOrderNumber'
import { useEmployeeOrderNumber } from '@/features/hr-admin/hooks'
import { ProfileItemLabel } from '@/features/profile/components/ProfileLayout'
import { Loader2 } from 'lucide-react'

/** Chỉ đọc — BE tính lại mỗi lần tải, không sửa tay. */
export function EmployeeOrderNumberField({ employeeId }: { employeeId: string }) {
  const { data, isLoading, isError } = useEmployeeOrderNumber(employeeId)

  return (
    <div className="flex min-w-0 flex-col gap-1" title={EMPLOYEE_ORDER_NUMBER_RULE}>
      <ProfileItemLabel lock="auto">Số thứ tự</ProfileItemLabel>
      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
        {isLoading ? (
          <Loader2 className="size-4 animate-spin text-slate-400" aria-label="Đang tải" />
        ) : data?.position != null ? (
          <span className="tabular-nums">{data.position}</span>
        ) : (
          <span className="font-normal text-slate-400">—</span>
        )}
      </div>
      {data ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {employeeOrderNumberHint(data)}
        </p>
      ) : isError ? (
        <p className="text-xs text-destructive">Không tải được số thứ tự</p>
      ) : null}
    </div>
  )
}
