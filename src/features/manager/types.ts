import type { z } from 'zod'
import type {
  managerClassApiSchema,
  managerMemberOptionApiSchema,
  teamMemberProgressApiSchema,
  teamProgressPageApiSchema,
} from '@/features/manager/schemas'

export type TeamMemberProgress = z.infer<typeof teamMemberProgressApiSchema>
export type TeamProgressPage = z.infer<typeof teamProgressPageApiSchema>
export type ManagerClass = z.infer<typeof managerClassApiSchema>
export type ManagerMemberOption = z.infer<typeof managerMemberOptionApiSchema>
