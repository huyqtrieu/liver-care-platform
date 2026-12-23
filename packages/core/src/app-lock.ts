import { authPolicy } from './access'

/** SRS 6.8 `appLockAfterBackgroundMin` (NFR-019, staff app — M2-L10). */
export const APP_LOCK_MS = authPolicy.appLockAfterBackgroundMin * 60_000

/** The staff app comes back to the foreground: lock when it stayed in the background 5 min or more. */
export const lockOnReturn = (backgroundAt: number | undefined, now: number): boolean =>
  backgroundAt !== undefined && now - backgroundAt >= APP_LOCK_MS
