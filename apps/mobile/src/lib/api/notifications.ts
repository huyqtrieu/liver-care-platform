import type { NotificationDetail, NotificationList } from '@liver-care/contracts'
import type { RequestKind } from '@liver-care/core'
import { api } from './client'

/** M5-L16b (FR-1208): the family's notifications; what one is about comes only from opening it. */
// shortcut: the newest 50, no paging; add "xem thêm" when families ask for older ones.
export const myNotifications = (kind?: RequestKind) => api<NotificationList>('/v1/me/notifications', { kind })
export const openNotification = (id: string) =>
  api<NotificationDetail>(`/v1/me/notifications/${encodeURIComponent(id)}/open`, { method: 'POST' })
