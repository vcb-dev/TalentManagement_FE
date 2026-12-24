import { useEffect, useState, useCallback } from 'react'
import type { MyDashboardResponse } from '@/features/dashboard/api'
import { LEVELS, type LevelCode } from '@/lib/constants'

export type PromotionCelebration = {
  fromLevel: LevelCode | null
  toLevel: LevelCode
  promotedAt: string
  displayName: string
  nextStarTopics?: Array<{ topic: string; objectives: string[] }>
}

const CELEBRATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

type PromotionHistoryItem = NonNullable<MyDashboardResponse['promotionHistory']>[number]

/** Lên cấp, hoặc thêm sao trong cùng cấp. Chỉnh giảm cũng nằm trong lịch sử nhưng không tính. */
export function isPromotion({ fromLevel, toLevel, note }: PromotionHistoryItem): boolean {
  if (!toLevel) return false
  if (!fromLevel) return true
  if (fromLevel === toLevel) return /sao|⭐/i.test(note ?? '')
  return LEVELS.indexOf(toLevel as LevelCode) > LEVELS.indexOf(fromLevel as LevelCode)
}

interface UsePromotionDetectionParams {
  isLoading: boolean
  meDashboard: MyDashboardResponse | null | undefined
  userId: string | undefined
  greetingName: string
}

/**
 * Detects recent promotions (level-up or star-up within 7 days)
 * and manages celebration state with localStorage dismissal.
 */
export function usePromotionDetection({
  isLoading,
  meDashboard,
  userId,
  greetingName,
}: UsePromotionDetectionParams) {
  const [celebration, setCelebration] = useState<PromotionCelebration | null>(null)

  useEffect(() => {
    if (isLoading || !meDashboard) return

    // Chỉ xét thay đổi mới nhất: vừa nâng xong lại bị chỉnh giảm thì không chúc mừng nữa.
    const recentPromo = meDashboard.promotionHistory?.[0]
    if (!recentPromo || !isPromotion(recentPromo)) return
    const promotedMsAgo = Date.now() - new Date(recentPromo.promotedAt).getTime()
    if (promotedMsAgo >= CELEBRATION_WINDOW_MS) return

    const dismissKey = `promo_seen_${userId}_${new Date(recentPromo.promotedAt).getTime()}`
    if (localStorage.getItem(dismissKey)) return

    setCelebration({
      fromLevel: recentPromo.fromLevel as LevelCode,
      toLevel: recentPromo.toLevel as LevelCode,
      promotedAt: recentPromo.promotedAt,
      displayName: recentPromo.note?.includes('Sao')
        ? `${greetingName} — ${recentPromo.note}`
        : greetingName,
      nextStarTopics: meDashboard.nextStarTopics,
    })
  }, [isLoading, meDashboard, userId, greetingName])

  const dismiss = useCallback(() => {
    if (celebration && userId) {
      const dismissKey = `promo_seen_${userId}_${new Date(celebration.promotedAt).getTime()}`
      localStorage.setItem(dismissKey, '1')
    }
    setCelebration(null)
  }, [celebration, userId])

  return { celebration, dismiss }
}
