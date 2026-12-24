import { authPolicy } from './access'

/** SRS 6.8 `appLockAfterBackgroundMin` (NFR-019, staff app — M2-L10). */
export const APP_LOCK_MS = authPolicy.appLockAfterBackgroundMin * 60_000

/** The staff app comes back to the foreground: lock when it stayed in the background 5 min or more. */
export const lockOnReturn = (backgroundAt: number | undefined, now: number): boolean =>
  backgroundAt !== undefined && now - backgroundAt >= APP_LOCK_MS

/**
 * The staff app starts (AF-08): a restored session opens unlocked only when it left the foreground less than 5 min ago.
 * No time, an unreadable one or one in the future (clock moved back) proves nothing, so it locks.
 */
export const lockOnStart = (restored: boolean, backgroundAt: number | undefined, now: number): boolean => {
  const away = now - (backgroundAt ?? Number.NaN)
  return restored && !(away >= 0 && away < APP_LOCK_MS)
}
