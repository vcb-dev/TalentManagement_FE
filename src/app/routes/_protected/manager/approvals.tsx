import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { CareerBoard } from '@/features/employee-career/components/CareerBoard'
import { LEVELS } from '@/lib/constants'
import { requireAnyPermissionId } from '@/lib/permissionGuards'
import { intParam, textParam, uuidOrNoneParam } from '@/lib/searchParams'

const careerSearchSchema = z.object({
  page: intParam(1, 9999),
  q: textParam,
  level: z.enum(LEVELS).optional().catch(undefined),
  star: intParam(0, 6),
  /** Chỉ hiện người chờ duyệt lên Biết việc. */
  pending: z.literal(true).optional().catch(undefined),
  departmentId: uuidOrNoneParam,
  teamId: z.string().uuid().optional().catch(undefined),
  positionId: z.string().uuid().optional().catch(undefined),
  teamPosition: textParam,
  cultureClassId: uuidOrNoneParam,
})

export const Route = createFileRoute('/_protected/manager/approvals')({
  validateSearch: (raw) => careerSearchSchema.parse(raw),
  beforeLoad: () => {
    requireAnyPermissionId('manager.approvals', 'career.level.edit')
  },
  component: CareerBoard,
})
