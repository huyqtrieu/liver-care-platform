import type { Appointment } from './types.ts'

/*
 * Appointment reminders kept on the phone itself (M5-L13, D-31; FR-1203, FR-602, NFR-019). Pure: which to set and which
 * to drop. A phone that stays closed cannot know a visit was cancelled, so the text always sends people to the app.
 */

/** Not approved: how long before and how often are waiting for PO + khoa (OQ-101). */
export const REMIND_BEFORE_MIN = 24 * 60

/** For a lock screen: no name, no kind of visit, no diagnosis, no time (NFR-019). Wording: proposal. */
export const reminderText = {
  title: 'Nhắc lịch hẹn',
  body: 'Bạn có lịch hẹn sắp tới. Mở ứng dụng để xem giờ và kiểm tra lịch có thay đổi không.',
} as const

const PREFIX = 'lc.appt.'
// iOS keeps at most 64 waiting notifications for one app.
const MOST = 50

export interface Reminder {
  /** Appointment id and its time: a visit that moves gets another id, so the old reminder is dropped. */
  id: string
  at: number
}

/**
 * `appointments`: of every record the account still reaches, or the reminders of a missing one are dropped. `scheduled`:
 * identifiers waiting on the phone now; those of other features are left alone.
 */
export function planReminders({
  appointments,
  scheduled,
  now,
  beforeMin = REMIND_BEFORE_MIN,
}: {
  appointments: readonly Pick<Appointment, 'id' | 'at' | 'status'>[]
  scheduled: readonly string[]
  now: number
  beforeMin?: number
}): { add: Reminder[]; cancel: string[] } {
  const wanted = appointments
    .filter((a) => a.status === 'daXacNhan')
    .map((a) => ({ id: `${PREFIX}${a.id}.${Date.parse(a.at)}`, at: Date.parse(a.at) - beforeMin * 60_000 }))
    .filter((r) => r.at > now)
    .sort((x, y) => x.at - y.at)
    .slice(0, MOST)
  return {
    add: wanted.filter((r) => !scheduled.includes(r.id)),
    cancel: scheduled.filter((id) => id.startsWith(PREFIX) && !wanted.some((r) => r.id === id)),
  }
}
