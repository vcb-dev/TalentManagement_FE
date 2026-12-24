import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/axios'
import { hrDocumentApi, hrDocumentCategoryApi } from './api'
import { hrDocumentKeys } from './queryKeys'
import type {
  HrDocumentCategoryInput,
  HrDocumentDetail,
  HrDocumentOwner,
  HrDocumentSaveInput,
  HrDocumentScope,
} from './types'

export function useHrDocuments(owner: HrDocumentOwner, enabled = true) {
  return useQuery({
    queryKey: hrDocumentKeys.list(owner),
    queryFn: () => hrDocumentApi.list(owner),
    enabled,
  })
}

export function useHrDocumentDetail(owner: HrDocumentOwner, id: string | null) {
  return useQuery({
    queryKey: hrDocumentKeys.detail(owner, id ?? ''),
    queryFn: () => hrDocumentApi.get(owner, id!),
    enabled: Boolean(id),
    // Luôn lấy bản mới khi mở trình soạn thảo — tránh sửa đè lên bản cũ trong cache.
    staleTime: 0,
    gcTime: 0,
  })
}

export function useHrDocumentCategories(scope: HrDocumentScope, enabled = true) {
  return useQuery({
    queryKey: hrDocumentKeys.categories(scope),
    queryFn: () => hrDocumentCategoryApi.list(scope),
    enabled,
  })
}

/** Danh sách + số tài liệu từng đầu mục đều đổi khi thêm / sửa / xoá tài liệu. */
function useInvalidateHrDocuments() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: hrDocumentKeys.all })
}

export function useSaveHrDocument(owner: HrDocumentOwner) {
  const invalidate = useInvalidateHrDocuments()
  return useMutation({
    mutationFn: (args: { id?: string; input: HrDocumentSaveInput }): Promise<HrDocumentDetail> =>
      args.id
        ? hrDocumentApi.update(owner, args.id, args.input)
        : hrDocumentApi.create(owner, args.input),
    onSuccess: () => {
      void invalidate()
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không lưu được tài liệu')
    },
  })
}

export function useDeleteHrDocument(owner: HrDocumentOwner) {
  const invalidate = useInvalidateHrDocuments()
  return useMutation({
    mutationFn: (id: string) => hrDocumentApi.remove(owner, id),
    onSuccess: () => {
      void invalidate()
      toast.success('Đã xoá tài liệu')
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không xoá được tài liệu')
    },
  })
}

export function useSaveHrDocumentCategory(scope: HrDocumentScope) {
  const invalidate = useInvalidateHrDocuments()
  return useMutation({
    mutationFn: (args: { id?: string; input: HrDocumentCategoryInput }) =>
      args.id
        ? hrDocumentCategoryApi.update(args.id, args.input)
        : hrDocumentCategoryApi.create(scope, args.input),
    onSuccess: (_saved, args) => {
      void invalidate()
      toast.success(args.id ? 'Đã cập nhật đầu mục' : 'Đã thêm đầu mục')
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không lưu được đầu mục')
    },
  })
}

export function useDeleteHrDocumentCategory() {
  const invalidate = useInvalidateHrDocuments()
  return useMutation({
    mutationFn: (id: string) => hrDocumentCategoryApi.remove(id),
    onSuccess: () => {
      void invalidate()
      toast.success('Đã xoá đầu mục')
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không xoá được đầu mục')
    },
  })
}

export function useReorderHrDocumentCategories(scope: HrDocumentScope) {
  const invalidate = useInvalidateHrDocuments()
  return useMutation({
    mutationFn: (ids: string[]) => hrDocumentCategoryApi.reorder(scope, ids),
    onSuccess: () => {
      void invalidate()
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e) || 'Không đổi được thứ tự')
    },
  })
}
