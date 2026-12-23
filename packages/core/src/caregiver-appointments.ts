import { type AppointmentRules, type AppointmentStatusValue, allowedTransitions } from './appointment-status'
import { VIDEO_WINDOW_UNAPPROVED, type VideoWindowConfig, videoWindow } from './video-window'

/*
 * Caregiver app buttons on the real API (M4-L9; FR-602, FR-601, FR-1302; D-22, D-23, D-31): server-corrected now
 * for the join window and the cancel deadline. The API decides again on every call.
 * Safety logic (HZ-63, HZ-66): sign-off by CSO + khoa pending (gate before UAT M7).
 */

interface Row {
  at: string
  status: AppointmentStatusValue
  mode: 'trucTiep' | 'video'
}

/** Device now + `clockOffsetMs` (D-31); unknown offset → device now. */
const serverNow = (offsetMs: number | null, deviceNow: number) => deviceNow + (offsetMs ?? 0)

export interface JoinButton {
  /** A confirmed video visit whose room has not closed yet. */
  show: boolean
  enabled: boolean
}

/**
 * "Vào phòng" for a caregiver row: shown for a confirmed video visit until the window closes, enabled inside the
 * window by server time. Offset unknown → enabled, so a wrong device clock never hides the room; the server answers
 * VIDEO_WINDOW_CLOSED (D-31).
 */
export function caregiverJoinButton(
  a: Row,
  offsetMs: number | null,
  deviceNow: number = Date.now(),
  config: VideoWindowConfig = VIDEO_WINDOW_UNAPPROVED,
): JoinButton {
  if (a.mode !== 'video' || a.status !== 'daXacNhan') return { show: false, enabled: false }
  if (offsetMs === null) return { show: true, enabled: true }
  const w = videoWindow({ at: a.at, status: a.status, mode: a.mode, now: serverNow(offsetMs, deviceNow), config })
  if (w.open) return { show: true, enabled: true }
  return { show: w.reason === 'early', enabled: false }
}

/**
 * The caregiver may cancel now (SRS 4.1a via `allowedTransitions`): only a `full` link books and cancels (FR-1504);
 * `choXacNhan` only by the booker (D-22), `daXacNhan` before the deadline by server time (D-23).
 */
export function caregiverCanCancel(
  a: Row & { bookedByMe: boolean },
  level: 'full' | 'view',
  offsetMs: number | null,
  deviceNow: number = Date.now(),
  rules?: AppointmentRules,
): boolean {
  return allowedTransitions({
    from: a.status,
    perms: level === 'full' ? ['appointment:request'] : ['record:read', 'video:join'],
    isBooker: a.bookedByMe,
    at: a.at,
    now: serverNow(offsetMs, deviceNow),
    rules,
  }).includes('huy')
}
