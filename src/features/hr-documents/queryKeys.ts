import type { HrDocumentOwner, HrDocumentScope } from './types'

export function hrDocumentOwnerKey(owner: HrDocumentOwner): string {
  return owner.kind === 'employee' ? `employee:${owner.userId}` : owner.kind
}

export const hrDocumentKeys = {
  all: ['hr-documents'] as const,
  lists: () => [...hrDocumentKeys.all, 'list'] as const,
  list: (owner: HrDocumentOwner) => [...hrDocumentKeys.lists(), hrDocumentOwnerKey(owner)] as const,
  detail: (owner: HrDocumentOwner, id: string) =>
    [...hrDocumentKeys.all, 'detail', hrDocumentOwnerKey(owner), id] as const,
  categories: (scope: HrDocumentScope) => [...hrDocumentKeys.all, 'categories', scope] as const,
}
