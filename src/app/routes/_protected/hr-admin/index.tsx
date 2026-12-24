import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { z } from 'zod'
import { pickEmployeeListFilters } from '@/features/hr-admin/employeeListFilters'
import { HrEmployeeList } from '@/features/hr-admin/components/HrEmployeeList'
import { requireEmployeeDirectoryAccess } from '@/features/hr-admin/requireHrAdmin'
import { LEVELS } from '@/lib/constants'
import { intParam, textParam, uuidOrNoneParam } from '@/lib/searchParams'

const hrAdminSearchSchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().min(10).max(100).optional().default(15),
  /** Tab lọc nhanh theo chức vụ: UUID `employee_positions` hoặc `none` = chưa có chức vụ. */
  positionId: uuidOrNoneParam,
  /** Không có → mặc định "Đang làm việc". */
  status: z.enum(['all', 'active', 'inactive', 'probation', 'reserved', 'transferred']).optional(),
  mode: z.enum(['view', 'edit']).optional(),
  // Bộ lọc trong popover — tên param trùng `EMPLOYEE_LIST_FILTER_KEYS`; giá trị lạ → bỏ lọc.
  level: z.enum(LEVELS).optional().catch(undefined),
  star: intParam(0, 6),
  teamPosition: textParam,
  departmentId: uuidOrNoneParam,
  teamId: z.string().uuid().optional().catch(undefined),
  jobTitle: textParam,
  teamLeaderId: uuidOrNoneParam,
  /** UUID dự án đang tham gia hoặc `none` = không tham gia dự án nào. */
  projectId: uuidOrNoneParam,
  /** Vào làm / nghỉ việc: theo ngày (đủ 3), theo tháng (tháng + năm) hoặc theo năm. */
  startDay: intParam(1, 31),
  startMonth: intParam(1, 12),
  startYear: intParam(1900, 2999),
  leaveDay: intParam(1, 31),
  leaveMonth: intParam(1, 12),
  leaveYear: intParam(1900, 2999),
  tenure: z.enum(['lt_3m', '3_6m', '6_12m', '1_3y', 'gte_3y']).optional().catch(undefined),
  gender: textParam,
  educationLevel: textParam,
  birthMonth: intParam(1, 12),
  cardStatus: z
    .enum(['NOT_ISSUED', 'TEMP_CARD_ISSUED', 'PHOTO_CARD_ISSUED', 'none'])
    .optional()
    .catch(undefined),
  /** UUID màu thẻ hoặc `none` = chưa có màu. */
  cardColorId: uuidOrNoneParam,
})

export const Route = createFileRoute('/_protected/hr-admin/')({
  validateSearch: (raw) => hrAdminSearchSchema.parse(raw),
  beforeLoad: () => {
    requireEmployeeDirectoryAccess()
  },
  component: HrAdminIndexPage,
})

function HrAdminIndexPage() {
  const search = Route.useSearch()
  const initialFilters = useMemo(
    () => ({
      page: search.page,
      pageSize: search.pageSize,
      positionIds: search.positionId,
      status: search.status === 'all' ? undefined : (search.status ?? 'active'),
      ...pickEmployeeListFilters(search),
    }),
    [search]
  )
  return <HrEmployeeList initialFilters={initialFilters} />
}
