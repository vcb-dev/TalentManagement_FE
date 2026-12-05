import type { EmployeeEntity } from '@/features/hr-admin/api'
import type { EmployeePosition, PositionLinkedRole } from '@/features/hr-admin/employeePosition'
import { ROLE_LABEL_VI } from '@/lib/roleLabels'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim())
}

export type DirectManagerOption = { value: string; label: string; name: string }

/**
 * "Quản lý cấp trên" chọn trong số người có chức vụ gắn vai trò Quản lý hoặc Ban lãnh đạo
 * (danh mục `employee_positions`) — theo chức vụ trên hồ sơ, không theo quyền đang có.
 */
const DIRECT_MANAGER_POSITION_ROLES = new Set<PositionLinkedRole>(['MANAGER', 'BOD'])

/** Id các chức vụ được chọn làm quản lý cấp trên — gửi `positionIds` cho GET /employees. */
export function directManagerPositionIds(
  positions: readonly Pick<EmployeePosition, 'id' | 'linkedRole'>[] | undefined
): string[] {
  return (positions ?? [])
    .filter((p) => DIRECT_MANAGER_POSITION_ROLES.has(p.linkedRole))
    .map((p) => p.id)
    .sort()
}

/** Kính ngữ HR hay gõ trước tên: "Anh Bùi Duy Cương", "chị Quế", "c Quế". */
const HONORIFIC_PREFIX_RE = /^(anh|chị|chi|a|c)\.?\s+/i

/**
 * Chuẩn hoá tên quản lý lưu dạng chữ để so khớp: bỏ kính ngữ đầu, bỏ phần chức danh sau dấu "-"
 * ("Đỗ Thị Thanh Huyền - Quản lý"), không phân biệt hoa thường / khoảng trắng.
 */
export function normalizeManagerName(raw: string): string {
  return raw
    .normalize('NFC')
    .split(/\s+-\s*|\s*-\s+/)[0]!
    .trim()
    .replace(HONORIFIC_PREFIX_RE, '')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi')
}

/** Map giá trị DB (tên hoặc UUID cũ) → id user cho select; không khớp ai thì giữ nguyên chuỗi. */
export function resolveDirectManagerFormValue(
  stored: string | null | undefined,
  managers: Pick<EmployeeEntity, 'id' | 'name'>[]
): string {
  const raw = stored?.trim() ?? ''
  if (!raw) return '__none'
  if (isUuid(raw) && managers.some((m) => m.id === raw)) return raw
  const key = normalizeManagerName(raw)
  const byName = key ? managers.filter((m) => normalizeManagerName(m.name) === key) : []
  // Trùng tên (hiếm) thì không đoán — để HR chọn lại.
  const [only] = byName
  return byName.length === 1 && only ? only.id : raw
}

export function buildDirectManagerSelectOptions(
  managers: EmployeeEntity[],
  employeeId: string,
  stored: string | null | undefined,
  positions?: readonly Pick<EmployeePosition, 'id' | 'name'>[]
): DirectManagerOption[] {
  const options: DirectManagerOption[] = managers
    .filter((m) => m.id !== employeeId)
    .map((m) => {
      const positionName =
        positions?.find((p) => p.id === m.positionId)?.name ?? ROLE_LABEL_VI[m.role]
      return { value: m.id, name: m.name, label: `${m.name} (${positionName})` }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))

  const raw = stored?.trim() ?? ''
  if (!raw) return options

  const resolved = resolveDirectManagerFormValue(raw, managers)
  if (!resolved || options.some((o) => o.value === resolved)) return options

  options.unshift({
    value: resolved,
    name: raw,
    label: isUuid(resolved)
      ? `${raw || 'Quản lý cũ'} (không còn trong danh sách)`
      : `${raw} (dữ liệu cũ)`,
  })
  return options
}

/** Chuyển id đã chọn trên form → tên lưu DB (cột direct_manager). */
export function directManagerIdToStoredName(
  formValue: string,
  managers: Pick<EmployeeEntity, 'id' | 'name'>[]
): string | null {
  const id = formValue.trim()
  if (!id || id === '__none') return null
  const match = managers.find((m) => m.id === id)
  if (match) return match.name.trim() || null
  if (isUuid(id)) return null
  return id
}
