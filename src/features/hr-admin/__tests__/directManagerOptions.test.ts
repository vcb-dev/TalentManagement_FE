import { describe, expect, it } from 'vitest'
import type { EmployeeEntity } from '@/features/hr-admin/api'
import {
  buildDirectManagerSelectOptions,
  directManagerIdToStoredName,
  directManagerPositionIds,
  normalizeManagerName,
  resolveDirectManagerFormValue,
} from '@/features/hr-admin/directManagerOptions'

const POS_MANAGER = { id: 'p-manager', name: 'Quản lý', linkedRole: 'MANAGER' as const }
const POS_BOD = { id: 'p-bod', name: 'Ban lãnh đạo', linkedRole: 'BOD' as const }
const POS_LEADER = { id: 'p-leader', name: 'Trưởng nhóm', linkedRole: 'LEADER' as const }
const POS_MEMBER = { id: 'p-member', name: 'Nhân viên', linkedRole: 'MEMBER' as const }

function manager(id: string, name: string, positionId: string | null): EmployeeEntity {
  return { id, name, positionId, role: 'MEMBER' } as unknown as EmployeeEntity
}

const CUONG = manager('u-cuong', 'Bùi Duy Cương', POS_BOD.id)
const DUNG = manager('u-dung', 'Yên Thị Thùy Dung', POS_MANAGER.id)
const PHA = manager('u-pha', 'PHẠM NGỌC PHA', POS_BOD.id)
const HUYEN = manager('u-huyen', 'Đỗ Thị Thanh Huyền', POS_MANAGER.id)
const MANAGERS = [CUONG, DUNG, PHA, HUYEN]

describe('directManagerPositionIds', () => {
  it('chỉ lấy chức vụ gắn vai trò Quản lý / Ban lãnh đạo', () => {
    expect(directManagerPositionIds([POS_MEMBER, POS_LEADER, POS_MANAGER, POS_BOD])).toEqual([
      'p-bod',
      'p-manager',
    ])
    expect(directManagerPositionIds(undefined)).toEqual([])
  })
})

describe('normalizeManagerName', () => {
  it('bỏ kính ngữ, phần chức danh sau "-", hoa thường', () => {
    expect(normalizeManagerName('Anh Bùi Duy Cương')).toBe('bùi duy cương')
    expect(normalizeManagerName('chị Trần Thanh Huyền')).toBe('trần thanh huyền')
    expect(normalizeManagerName('ĐỖ THỊ THANH HUYỀN  - QUẢN LÝ')).toBe('đỗ thị thanh huyền')
    expect(normalizeManagerName('Phạm Ngọc Pha - BOD')).toBe('phạm ngọc pha')
  })

  it('không cắt tên chỉ vì bắt đầu bằng "An"/"Cao"', () => {
    expect(normalizeManagerName('An Văn Bình')).toBe('an văn bình')
    expect(normalizeManagerName('Cao Thị Lan')).toBe('cao thị lan')
  })
})

describe('resolveDirectManagerFormValue', () => {
  it('khớp tên lưu cũ ("Anh …", chữ hoa, kèm chức danh) về đúng người', () => {
    expect(resolveDirectManagerFormValue('Anh Bùi Duy Cương', MANAGERS)).toBe('u-cuong')
    expect(resolveDirectManagerFormValue('Phạm Ngọc Pha', MANAGERS)).toBe('u-pha')
    expect(resolveDirectManagerFormValue('ĐỖ THỊ THANH HUYỀN - Manager Kinh Doanh', MANAGERS)).toBe(
      'u-huyen'
    )
  })

  it('trống → __none; không khớp ai → giữ nguyên chuỗi', () => {
    expect(resolveDirectManagerFormValue('  ', MANAGERS)).toBe('__none')
    expect(resolveDirectManagerFormValue('Bổ Sung Sau', MANAGERS)).toBe('Bổ Sung Sau')
  })

  it('trùng tên → không đoán', () => {
    const twin = manager('u-cuong-2', 'Bùi Duy Cương', POS_MANAGER.id)
    expect(resolveDirectManagerFormValue('Anh Bùi Duy Cương', [...MANAGERS, twin])).toBe(
      'Anh Bùi Duy Cương'
    )
  })
})

describe('buildDirectManagerSelectOptions', () => {
  const positions = [POS_MANAGER, POS_BOD]

  it('nhãn kèm tên chức vụ, bỏ chính nhân sự đang sửa, sắp theo tên', () => {
    const options = buildDirectManagerSelectOptions(MANAGERS, 'u-pha', null, positions)
    expect(options.map((o) => o.label)).toEqual([
      'Bùi Duy Cương (Ban lãnh đạo)',
      'Đỗ Thị Thanh Huyền (Quản lý)',
      'Yên Thị Thùy Dung (Quản lý)',
    ])
  })

  it('tên lưu cũ khớp được thì không thêm dòng "dữ liệu cũ"', () => {
    const options = buildDirectManagerSelectOptions(MANAGERS, 'x', 'Anh Bùi Duy Cương', positions)
    expect(options.some((o) => o.label.includes('dữ liệu cũ'))).toBe(false)
  })

  it('tên lưu cũ không khớp → thêm dòng "dữ liệu cũ" lên đầu', () => {
    const options = buildDirectManagerSelectOptions(MANAGERS, 'x', 'Bổ Sung Sau', positions)
    expect(options[0]).toMatchObject({ value: 'Bổ Sung Sau', label: 'Bổ Sung Sau (dữ liệu cũ)' })
  })
})

describe('directManagerIdToStoredName', () => {
  it('lưu tên chuẩn của người được chọn', () => {
    expect(directManagerIdToStoredName('u-cuong', MANAGERS)).toBe('Bùi Duy Cương')
    expect(directManagerIdToStoredName('__none', MANAGERS)).toBeNull()
    expect(directManagerIdToStoredName('Bổ Sung Sau', MANAGERS)).toBe('Bổ Sung Sau')
  })
})
