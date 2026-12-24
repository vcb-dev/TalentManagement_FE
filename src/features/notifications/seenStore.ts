import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SeenNotificationsStore {
  /** Id người dùng → khoá các thông báo đã xem (lưu theo trình duyệt). */
  seen: Record<string, string[]>
  /** Ghi đè bằng danh sách đang hiện nên thông báo hết hạn tự rơi khỏi bộ nhớ. */
  markSeen: (userId: string, keys: string[]) => void
}

/** Store chung vì chuông được dựng ở cả thanh trên mobile lẫn desktop. */
export const useSeenNotifications = create<SeenNotificationsStore>()(
  persist(
    (set) => ({
      seen: {},
      markSeen: (userId, keys) => set((s) => ({ seen: { ...s.seen, [userId]: keys } })),
    }),
    { name: 'vcb-hrm-seen-notifications' }
  )
)
