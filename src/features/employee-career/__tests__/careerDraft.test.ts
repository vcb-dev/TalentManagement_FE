import { describe, expect, it } from 'vitest'
import { isPromotion } from '@/features/employee-dashboard/hooks/usePromotionDetection'
import { careerText, sameCareer, withLevel, withStar } from '../careerDraft'

const saved = { level: 'biet_viec', stars: 4 } as const

describe('careerDraft', () => {
  it('đổi cấp thì sao về 0; chọn lại cấp đang lưu thì lấy lại số sao cũ', () => {
    expect(withLevel(saved, 'duoc_viec')).toEqual({ level: 'duoc_viec', stars: 0 })
    expect(sameCareer(withLevel(saved, 'biet_viec'), saved)).toBe(true)
  })

  it('bấm sao để đặt, bấm lại sao cuối để bớt — về được 0 sao', () => {
    expect(withStar(saved, 6).stars).toBe(6)
    expect(withStar(saved, 2).stars).toBe(2)
    expect(withStar(saved, 4).stars).toBe(3)
    expect(withStar({ ...saved, stars: 1 }, 1).stars).toBe(0)
  })

  it('Tập sự không ghi số sao', () => {
    expect(careerText({ level: 'tap_su', stars: 0 })).toBe('Tập sự')
    expect(careerText(saved)).toBe('Biết việc · 4 sao')
  })
})

describe('isPromotion — chỉ chúc mừng khi được nâng', () => {
  const promotedAt = '2026-12-24T00:00:00.000Z'
  it('lên cấp / thêm sao', () => {
    expect(isPromotion({ promotedAt, fromLevel: 'tap_su', toLevel: 'biet_viec' })).toBe(true)
    expect(isPromotion({ promotedAt, fromLevel: null, toLevel: 'tap_su' })).toBe(true)
    expect(
      isPromotion({
        promotedAt,
        fromLevel: 'biet_viec',
        toLevel: 'biet_viec',
        note: 'Đạt mốc ⭐ Sao 3',
      })
    ).toBe(true)
  })

  it('chỉnh giảm cấp / giảm sao', () => {
    expect(isPromotion({ promotedAt, fromLevel: 'duoc_viec', toLevel: 'biet_viec' })).toBe(false)
    expect(
      isPromotion({
        promotedAt,
        fromLevel: 'biet_viec',
        toLevel: 'biet_viec',
        note: 'Điều chỉnh giảm: Biết việc 4★ → Biết việc 2★',
      })
    ).toBe(false)
  })
})
