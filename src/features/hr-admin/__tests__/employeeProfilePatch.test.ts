import { describe, expect, it } from 'vitest'
import {
  buildEmployeeProfilePatch,
  storedExtraTeamIds,
  storedFormValue,
  type EmployeeProfileEdit,
} from '@/features/hr-admin/employeeProfilePatch'
import { EMPLOYEE_PATCH_KEYS } from '@/features/hr-admin/types'
import type { ProfileSectionId } from '@/features/profile/components/ProfileLayout/profileLayoutConfig'
import type { MeUserSelf } from '@/features/profile/userSelf.types'
import type { Role } from '@/types/auth'

const CUONG = { id: '11111111-1111-4111-8111-111111111111', name: 'Bùi Duy Cương' }
const DUNG = { id: '22222222-2222-4222-8222-222222222222', name: 'Yên Thị Thùy Dung' }
const MANAGERS = [CUONG, DUNG]

/** Nhân sự thiếu cả nhóm lẫn mã khối — ca hai mục từng khoá lẫn nhau. */
const EMPLOYEE = {
  id: 'e-1',
  fullNameLegal: 'Nguyễn Văn A',
  displayName: null,
  jobTitle: 'Hành chính-Kế toán',
  teamPosition: 'Part-time',
  divisionId: null,
  teamId: null,
  managerBlockCode: null,
  directManager: null,
  teamLeaderUserId: null,
  birthDate: '2000-01-02',
  phonePrimary: '0900000000',
  extraTeamIds: [],
} as unknown as MeUserSelf

function patch(
  sectionId: ProfileSectionId,
  changes: Partial<EmployeeProfileEdit>,
  opts: { employee?: Partial<MeUserSelf>; targetRole?: Role } = {}
) {
  const employee = { ...EMPLOYEE, ...opts.employee } as MeUserSelf
  const stored = Object.fromEntries(
    EMPLOYEE_PATCH_KEYS.map((k) => [k, storedFormValue(employee, k)])
  ) as Omit<EmployeeProfileEdit, 'extraTeamIds'>
  return buildEmployeeProfilePatch({
    sectionId,
    edit: {
      ...stored,
      extraTeamIds: storedExtraTeamIds(employee),
      ...changes,
    } as EmployeeProfileEdit,
    employee,
    managers: MANAGERS,
    targetRole: opts.targetRole ?? 'MEMBER',
  })
}

describe('buildEmployeeProfilePatch', () => {
  it('lưu "Vị trí công việc" không gửi kèm mã khối đang trống', () => {
    expect(patch('position', { divisionId: 'd-1', teamId: 't-1' })).toEqual({
      divisionId: 'd-1',
      teamId: 't-1',
      role: 'MEMBER',
    })
  })

  it('lưu "Quản lý & phụ trách" không gửi kèm nhóm đang trống', () => {
    expect(
      patch('management', {
        managerBlockCode: ' 3 ',
        teamLeaderUserId: 'u-leader',
        directManager: CUONG.id,
      })
    ).toEqual({
      managerBlockCode: '3',
      teamLeaderUserId: 'u-leader',
      directManager: 'Bùi Duy Cương',
    })
  })

  it('không đổi gì thì patch rỗng', () => {
    expect(patch('position', {})).toEqual({})
    expect(patch('management', { directManager: '__none', teamLeaderUserId: '__none' })).toEqual({})
  })

  it('xoá giá trị đang có thì gửi null', () => {
    const employee = { teamLeaderUserId: 'u-leader', directManager: 'Bùi Duy Cương' }
    expect(
      patch('management', { teamLeaderUserId: '__none', directManager: '' }, { employee })
    ).toEqual({ teamLeaderUserId: null, directManager: null })
  })

  it('tên quản lý lưu dạng cũ mà không chọn lại thì giữ nguyên', () => {
    const employee = { directManager: 'Anh Bùi Duy Cương' }
    expect(patch('management', { managerBlockCode: '1' }, { employee })).toEqual({
      managerBlockCode: '1',
    })
    expect(patch('management', { directManager: CUONG.id }, { employee })).toEqual({})
    expect(patch('management', { directManager: DUNG.id }, { employee })).toEqual({
      directManager: 'Yên Thị Thùy Dung',
    })
  })

  it('bỏ nhóm khi chuyển sang chức vụ Quản lý thì gửi vai trò đích', () => {
    expect(
      patch('position', { teamId: '' }, { employee: { teamId: 't-1' }, targetRole: 'MANAGER' })
    ).toEqual({ teamId: null, role: 'MANAGER' })
  })

  it('nhóm bổ sung chỉ gửi khi đổi', () => {
    const employee = { teamId: 't-1', extraTeamIds: ['t-2'] }
    expect(patch('position', { extraTeamIds: ['t-2', 't-3'] }, { employee })).toEqual({
      extraTeamIds: ['t-2', 't-3'],
    })
  })

  it('không gửi file tải lên qua endpoint riêng', () => {
    expect(patch('idCard', { attachmentIdFront: 'x', identityNumber: '012345678901' })).toEqual({
      identityNumber: '012345678901',
    })
  })
})
