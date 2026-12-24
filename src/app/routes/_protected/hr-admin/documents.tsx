import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { HrDocumentsAdminScreen } from '@/features/hr-documents/components/HrDocumentsAdminScreen'
import { requireAnyPermissionId } from '@/lib/permissionGuards'

const documentsSearchSchema = z.object({
  /** Không có = kho tài liệu. */
  tab: z.enum(['employee-categories']).optional().catch(undefined),
})

/** Kho tài liệu hành chính + đầu mục giấy tờ trong hồ sơ nhân sự — chỉ admin (`hr.documents.manage`). */
export const Route = createFileRoute('/_protected/hr-admin/documents')({
  validateSearch: (raw) => documentsSearchSchema.parse(raw),
  beforeLoad: () => requireAnyPermissionId('hr.documents.manage'),
  component: HrDocumentsPage,
})

function HrDocumentsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <HrDocumentsAdminScreen
      tab={search.tab ?? 'library'}
      onTabChange={(tab) =>
        void navigate({ search: { tab: tab === 'library' ? undefined : tab }, replace: true })
      }
    />
  )
}
