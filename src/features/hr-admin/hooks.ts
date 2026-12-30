import { getApiErrorMessage } from '@/lib/axios'
import type { CreateEmployeeInput, PatchEmployeeInput } from '@/types/api'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  employeeApi,
  type CreateEmployeeMeta,
  type IdCardPhotoField,
  type PrivateDocField,
} from './api'
import { directManagerPositionIds } from './directManagerOptions'
import { useEmployeePositions } from './employeePositionHooks'
import { employeeKeys } from './queryKeys'
import { dashboardKeys } from '@/features/dashboard/queryKeys'
import { careerText } from '@/features/employee-career/careerDraft'
import type { EditEmployeeBody, EmployeeCareerPlacement, EmployeeFilters } from './types'

type EmployeeListData = Awaited<ReturnType<typeof employeeApi.getAll>>

/**
 * Có bất kỳ action (mutation) nào đang chạy không — dùng để khoá các nút hành động
 * khác trong lúc một thao tác (lưu, vô hiệu hoá, upload ảnh, mở tài liệu…) chưa xong,
 * tránh bấm chồng gây ghi đè/double-submit.
 */
export function useAnyActionPending(): boolean {
  return useIsMutating() > 0
}

export function useEmployees(filters: EmployeeFilters) {
  return useQuery({
    queryKey: employeeKeys.list(filters),
    queryFn: () => employeeApi.getAll(filters),
    // DB ở xa nên endpoint list tốn ~2.5s khi BE cache miss — giữ data 60s để
    // chuyển trang/quay lại không phải chờ lại; mutation vẫn invalidate ngay.
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  })
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: employeeKeys.detail(id),
    queryFn: () => employeeApi.getById(id),
    enabled: id.length > 0,
  })
}

/**
 * Nhân sự đang làm việc có chức vụ Quản lý / Ban lãnh đạo cho select "Quản lý cấp trên"
 * (lọc theo chức vụ trên hồ sơ, không theo quyền — xem `directManagerPositionIds`).
 */
export function useDirectManagerOptions() {
  const { data: positions } = useEmployeePositions()
  const positionIds = directManagerPositionIds(positions)
  const filters: EmployeeFilters = {
    page: 1,
    pageSize: 500,
    status: 'active',
    positionIds: positionIds.join(','),
  }
  return useQuery({
    queryKey: employeeKeys.list(filters),
    queryFn: () => employeeApi.getAll(filters),
    enabled: positionIds.length > 0,
    staleTime: 5 * 60_000,
  })
}

const TEAM_LEADER_FILTERS: EmployeeFilters = {
  page: 1,
  pageSize: 500,
  roles: 'LEADER',
  status: 'active',
}

/** Trưởng nhóm đang làm việc cho select "Trưởng nhóm quản lý trực tiếp". */
export function useTeamLeaderOptions() {
  return useQuery({
    queryKey: employeeKeys.list(TEAM_LEADER_FILTERS),
    queryFn: () => employeeApi.getAll(TEAM_LEADER_FILTERS),
    staleTime: 5 * 60_000,
  })
}

export function useCultureClasses() {
  return useQuery({
    queryKey: employeeKeys.cultureClasses(),
    queryFn: () => employeeApi.getCultureClasses(),
    staleTime: 5 * 60_000,
  })
}

/** Mã định danh NV kế tiếp — gợi ý trên form Thêm nhân sự; BE cấp lại lúc lưu nên không lo trùng. */
export function useNextEmployeeIdentifier() {
  return useQuery({
    queryKey: employeeKeys.nextIdentifier(),
    queryFn: () => employeeApi.getNextIdentifier(),
  })
}

export function useCreateEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { input: CreateEmployeeInput; meta?: CreateEmployeeMeta }) =>
      employeeApi.create(args.input, args.meta),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: employeeKeys.lists() })
      void qc.invalidateQueries({ queryKey: employeeKeys.orderNumbers() })
      void qc.invalidateQueries({ queryKey: employeeKeys.nextIdentifier() })
      toast.success('Đã tạo nhân viên')
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không thể tạo nhân viên')
    },
  })
}

export function useUpdateEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; patch: PatchEmployeeInput }) =>
      employeeApi.update(args.id, args.patch),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: employeeKeys.detail(id) })
      void qc.invalidateQueries({ queryKey: employeeKeys.detailEmployeeByID(id) })
      void qc.invalidateQueries({ queryKey: employeeKeys.lists() })
      void qc.invalidateQueries({ queryKey: employeeKeys.orderNumbers() })
      toast.success('Đã cập nhật nhân viên')
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không thể cập nhật nhân viên')
    },
  })
}

/** Làm mới mọi nơi hiện cấp / sao; promise xong khi danh sách nhân sự đã tải lại. */
function refreshCareer(qc: QueryClient, id: string): Promise<void> {
  void qc.invalidateQueries({ queryKey: dashboardKeys.all })
  void qc.invalidateQueries({ queryKey: employeeKeys.detail(id) })
  void qc.invalidateQueries({ queryKey: employeeKeys.detailEmployeeByID(id) })
  return qc.invalidateQueries({ queryKey: employeeKeys.lists() })
}

/** Đặt cấp + sao; `isPending` kéo dài tới khi danh sách tải lại xong nên thẻ không nháy về giá trị cũ. */
export function useSetEmployeeCareer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; name: string; placement: EmployeeCareerPlacement }) =>
      employeeApi.setCareer(args.id, args.placement),
    onSuccess: (_data, { id, name, placement }) => {
      toast.success(`Đã cập nhật ${name}: ${careerText(placement)}`)
      return refreshCareer(qc, id)
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không thể cập nhật cấp độ / sao')
    },
  })
}

/** Quét người đủ điều kiện lên Biết việc; xong khi danh sách nhân sự đã tải lại. */
export function useScanPromotions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => employeeApi.scanPromotions(),
    onSuccess: ({ added, total }) => {
      if (added > 0) toast.success(`Đã đưa ${added} người vào danh sách chờ duyệt`)
      else if (total > 0) toast.info(`Không có thêm ai đủ điều kiện, ${total} người vẫn chờ duyệt`)
      else toast.info('Chưa có ai đủ điều kiện lên Biết việc')
      return qc.invalidateQueries({ queryKey: employeeKeys.lists() })
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không quét được người đủ điều kiện')
    },
  })
}

/** Duyệt một người đang chờ lên Biết việc. */
export function useApprovePromotion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; name: string }) => employeeApi.approvePromotion(args.id),
    onSuccess: (_data, { name }) => {
      toast.success(`Đã duyệt ${name} lên ${careerText({ level: 'biet_viec', stars: 0 })}`)
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không thể duyệt thăng cấp')
    },
    // Lỗi cũng tải lại: thường là người khác vừa duyệt, thẻ trên màn hình đã cũ.
    onSettled: (_data, _error, { id }) => refreshCareer(qc, id),
  })
}

/** Nhân sự vừa đủ 3 tháng làm việc — nguồn thông báo trên chuông. */
export function useTenureMilestones(enabled: boolean) {
  return useQuery({
    queryKey: employeeKeys.tenureMilestones(),
    queryFn: () => employeeApi.getTenureMilestones(),
    enabled,
    staleTime: 5 * 60_000,
    refetchInterval: 30 * 60_000,
  })
}

export function useDeactivateEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => employeeApi.deactivate(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: employeeKeys.lists() })
      const snapshots = qc.getQueriesData({ queryKey: employeeKeys.lists() }) as [
        readonly unknown[],
        EmployeeListData | undefined,
      ][]
      snapshots.forEach(([key, old]) => {
        if (!old) return
        qc.setQueryData(key, {
          ...old,
          data: old.data.map((e) => (e.id === id ? { ...e, status: 'INACTIVE' as const } : e)),
        })
      })
      return { snapshots }
    },
    onError: (err, _id, ctx) => {
      ctx?.snapshots?.forEach(([key, data]) => {
        qc.setQueryData(key, data)
      })
      toast.error(getApiErrorMessage(err) || 'Không thể vô hiệu hóa nhân viên')
    },
    onSuccess: (_data, id) => {
      void qc.invalidateQueries({ queryKey: employeeKeys.detail(id) })
      void qc.invalidateQueries({ queryKey: employeeKeys.detailEmployeeByID(id) })
      void qc.invalidateQueries({ queryKey: employeeKeys.lists() })
      void qc.invalidateQueries({ queryKey: employeeKeys.orderNumbers() })
      toast.success('Đã vô hiệu hóa tài khoản')
    },
  })
}

export function useEmployeeById(id: string) {
  return useQuery({
    queryKey: employeeKeys.detailEmployeeByID(id),
    queryFn: () => employeeApi.getEmployeeById(id),
    enabled: id.length > 0,
  })
}

/** Sinh signed URL tạm để xem CCCD/CV (bucket riêng tư) — gọi khi bấm "Xem", không tự fetch. */
export function useAttachmentSignedUrl() {
  return useMutation({
    mutationFn: (args: { id: string; field: string }) =>
      employeeApi.getAttachmentSignedUrl(args.id, args.field),
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không thể mở tài liệu')
    },
  })
}

/** Signed URL sống 5 phút — cache 4 phút. */
export function useAttachmentPreviewUrl(
  id: string,
  field: IdCardPhotoField,
  objectPath: string | null | undefined
) {
  const path = objectPath?.trim() ?? ''
  return useQuery({
    queryKey: employeeKeys.attachmentPreview(id, field, path),
    queryFn: () => employeeApi.getAttachmentSignedUrl(id, field),
    enabled: id.length > 0 && path.length > 0,
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
  })
}

/** Không refetch hồ sơ (sẽ `reset` form, mất thay đổi chưa lưu) — chỉ đánh dấu stale. */
export function useUploadAttachment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; field: PrivateDocField; file: File }) =>
      employeeApi.uploadAttachment(args.id, args.field, args.file),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({
        queryKey: employeeKeys.detailEmployeeByID(id),
        refetchType: 'none',
      })
    },
  })
}

export function useUpdateEmployeeById() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; patch: EditEmployeeBody }) => {
      return employeeApi.updateEmployeeById(args.id, args.patch)
    },
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: employeeKeys.detailEmployeeByID(id) })
      void qc.invalidateQueries({ queryKey: employeeKeys.lists() })
      void qc.invalidateQueries({ queryKey: employeeKeys.orgChanges(id) })
      void qc.invalidateQueries({ queryKey: employeeKeys.orderNumbers() })
      toast.success('Đã cập nhật nhân viên')
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không thể cập nhật nhân viên')
    },
  })
}

/** Query riêng (không nằm trong hồ sơ) để làm mới STT mà không `reset` form đang sửa. */
export function useEmployeeOrderNumber(id: string) {
  return useQuery({
    queryKey: employeeKeys.orderNumber(id),
    queryFn: () => employeeApi.getOrderNumber(id),
    enabled: id.length > 0,
  })
}

export function useEmployeeOrgChanges(id: string) {
  return useQuery({
    queryKey: employeeKeys.orgChanges(id),
    queryFn: () => employeeApi.listOrgChanges(id),
    enabled: id.length > 0,
  })
}
