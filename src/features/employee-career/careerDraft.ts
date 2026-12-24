import type { EmployeeCareerPlacement } from '@/features/hr-admin/types'
import { LEVEL_LABELS, STARS_PER_LEVEL, type LevelCode } from '@/lib/constants'

export function sameCareer(a: EmployeeCareerPlacement, b: EmployeeCareerPlacement): boolean {
  return a.level === b.level && a.stars === b.stars
}

/** Sang cấp khác thì sao đếm lại từ 0; quay về cấp đang lưu thì lấy lại số sao đang lưu. */
export function withLevel(
  saved: EmployeeCareerPlacement,
  level: LevelCode
): EmployeeCareerPlacement {
  return level === saved.level ? saved : { level, stars: 0 }
}

/** Bấm sao thứ n = đủ n sao; bấm lại đúng sao cuối đang sáng = bớt sao đó. */
export function withStar(draft: EmployeeCareerPlacement, clicked: number): EmployeeCareerPlacement {
  return { ...draft, stars: draft.stars === clicked ? clicked - 1 : clicked }
}

export function careerText({ level, stars }: EmployeeCareerPlacement): string {
  return STARS_PER_LEVEL[level] > 0 ? `${LEVEL_LABELS[level]} · ${stars} sao` : LEVEL_LABELS[level]
}
