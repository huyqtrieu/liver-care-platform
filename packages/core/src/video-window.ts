import type { AppointmentStatusValue } from './appointment-status'
import { contacts } from './labels'

/*
 * Video room window, token TTL, denial messages and Vietnam-time display (M4-L3; FR-1302, SRS 6.8; D-05, D-06, D-17,
 * D-31). The API decides with these (L7a); clients use them only to enable the join button (L9).
 * Safety logic (HZ-63, HZ-66): sign-off by CSO + khoa pending (gate before UAT M7).
 */

/** Same literals as the contract's `videoDeniedReasonSchema` (L1); kept here so core does not import contracts. */
export type VideoDeniedReason = 'early' | 'late' | 'notConfirmed' | 'notVideo' | 'otherDevice'
export type VideoWindowDenial = Exclude<VideoDeniedReason, 'otherDevice'>

const MIN = 60_000

export interface VideoWindowConfig {
  /** Room opens this long before the appointment (−10 phút, SRS 6.8; khoa xác nhận tại UAT M7 — OQ-050). */
  openBeforeMs: number
  /** Room closes this long after the appointment (+60 phút, same source). */
  closeAfterMs: number
  /** Token lives at most this long from issue (2 giờ, chưa duyệt — OQ-090). */
  tokenMaxMs: number
  /** Token never outlives the window end by more than this (60 phút, chưa duyệt — OQ-090). */
  tokenAfterWindowMs: number
}

/** Values not approved yet (OQ-090, OQ-050); the API reads its own config and passes it in. */
export const VIDEO_WINDOW_UNAPPROVED: VideoWindowConfig = {
  openBeforeMs: 10 * MIN,
  closeAfterMs: 60 * MIN,
  tokenMaxMs: 120 * MIN,
  tokenAfterWindowMs: 60 * MIN,
}

const ms = (t: string | number) => (typeof t === 'number' ? t : Date.parse(t))

export interface VideoWindowInput {
  /** Appointment time, ISO or epoch ms (UTC). */
  at: string | number
  status: AppointmentStatusValue
  mode: 'trucTiep' | 'video'
  /** Server time: on the API `Date.now()`, on a client device time + `clockOffsetMs` (D-31). */
  now: string | number
  config?: VideoWindowConfig
}

export type VideoWindowResult = { open: true } | { open: false; reason: VideoWindowDenial }

/** Closed interval [at − openBefore, at + closeAfter]; outside it, not `daXacNhan` or not `video` → 403 VIDEO_WINDOW_CLOSED. */
export function videoWindow(input: VideoWindowInput): VideoWindowResult {
  const { openBeforeMs, closeAfterMs } = input.config ?? VIDEO_WINDOW_UNAPPROVED
  if (input.mode !== 'video') return { open: false, reason: 'notVideo' }
  if (input.status !== 'daXacNhan') return { open: false, reason: 'notConfirmed' }
  const at = ms(input.at)
  const now = ms(input.now)
  if (now < at - openBeforeMs) return { open: false, reason: 'early' }
  if (now > at + closeAfterMs) return { open: false, reason: 'late' }
  return { open: true }
}

/** Token expiry in epoch ms: `min(iat + 2 giờ, at + 60 phút + 60 phút)` (D-06, literal SRS reading — OQ-090). */
export function videoTokenExpiry(iat: string | number, at: string | number, config = VIDEO_WINDOW_UNAPPROVED): number {
  return Math.min(ms(iat) + config.tokenMaxMs, ms(at) + config.closeAfterMs + config.tokenAfterWindowMs)
}

/**
 * Server time minus device time from an API response's `Date` header (D-31); `null` when missing or unreadable — then
 * the client enables the button and lets the server answer VIDEO_WINDOW_CLOSED. Server now = device now + offset.
 */
export function clockOffsetMs(dateHeader: string | null | undefined, deviceNow: number = Date.now()): number | null {
  const server = dateHeader ? Date.parse(dateHeader) : Number.NaN
  return Number.isNaN(server) ? null : server - deviceNow
}

export interface VideoDeniedMessage {
  title: string
  body: string
  /** Shown under every message: the way to be seen when the call does not happen (HZ-63, FR-1301). */
  fallback: string
  phone: string
}

const FALLBACK = `Nếu không vào được phòng, gia đình đưa trẻ đến khám trực tiếp hoặc gọi ${contacts.departmentLabel}. Khi trẻ có dấu hiệu nặng, gọi ${contacts.emergency} hoặc đến cấp cứu gần nhất, không chờ gọi video.`

const minutes = (v: number) => `${Math.round(v / MIN)} phút`

// Wording: proposal, pending CSO + khoa.
const MESSAGES = (
  c: VideoWindowConfig,
): Record<VideoDeniedReason | 'generic', Pick<VideoDeniedMessage, 'title' | 'body'>> => ({
  early: {
    title: 'Chưa đến giờ vào phòng',
    body: `Phòng khám video mở từ ${minutes(c.openBeforeMs)} trước giờ hẹn. Quay lại vào lúc đó.`,
  },
  late: {
    title: 'Đã hết giờ vào phòng',
    body: `Phòng khám video chỉ mở đến ${minutes(c.closeAfterMs)} sau giờ hẹn. Gọi khoa để hẹn lại.`,
  },
  notConfirmed: {
    title: 'Lịch hẹn chưa được khoa xác nhận',
    body: 'Chỉ vào phòng được khi khoa đã xác nhận lịch hẹn.',
  },
  notVideo: {
    title: 'Lịch hẹn này là khám trực tiếp',
    body: 'Lịch này không khám qua video. Đưa trẻ đến khoa đúng giờ hẹn.',
  },
  otherDevice: {
    title: 'Tài khoản đang ở trong phòng trên máy khác',
    body: 'Thoát phòng trên máy kia rồi thử lại.',
  },
  generic: {
    title: 'Không vào được phòng khám video',
    body: 'Hiện chưa vào được phòng khám video cho lịch hẹn này.',
  },
})

const REASONS = new Set<string>(['early', 'late', 'notConfirmed', 'notVideo', 'otherDevice'])

/** `details[]` entry `{path: 'reason', code}` (D-05); anything else → `undefined`. */
const reasonOf = (details: unknown): VideoDeniedReason | undefined => {
  if (!Array.isArray(details)) return undefined
  for (const d of details as unknown[]) {
    if (typeof d !== 'object' || d === null) continue
    const { path, code } = d as { path?: unknown; code?: unknown }
    if (path === 'reason' && typeof code === 'string' && REASONS.has(code)) return code as VideoDeniedReason
  }
  return undefined
}

/** Message for a refused video token from the error envelope's `details` (L10, L11); no reason → generic text. */
export function videoDeniedMessage(
  error: { details?: unknown } | null | undefined,
  config = VIDEO_WINDOW_UNAPPROVED,
): VideoDeniedMessage {
  const msg = MESSAGES(config)[reasonOf(error?.details) ?? 'generic']
  return { ...msg, fallback: FALLBACK, phone: contacts.department }
}

const VN_OFFSET_MS = 7 * 60 * MIN
const pad = (n: number) => String(n).padStart(2, '0')

/** Appointment time in Vietnam as `HH:mm dd/MM/yyyy` (D-17), whatever the device time zone. */
export function appointmentTimeVn(at: string | number): string {
  // Vietnam is UTC+7 with no DST, so a fixed shift is exact and avoids Intl time-zone gaps on Hermes.
  const d = new Date(ms(at) + VN_OFFSET_MS)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
}
