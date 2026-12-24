import type { AppointmentStatusValue } from './appointment-status'
import { roleLabel } from './labels'
import type { Role } from './types'
import { type VideoDeniedMessage, videoDeniedMessage } from './video-window'

/*
 * Web/app video room helpers (M4-L10; FR-1301, FR-1302; D-21, D-29, D-35; HZ-63, HZ-64). Wording: proposal, pending PO +
 * khoa (D-28). Safety logic: sign-off by khoa pending (gate before UAT M7).
 */

/** Access basis the API puts in the participant attributes (L7a, D-35). */
export const accessBasisLabel: Record<string, string> = {
  team: 'Nhóm điều trị',
  head: 'Trưởng khoa',
  breakGlass: 'Truy cập khẩn cấp (break-glass)',
  caregiver: 'Người chăm sóc',
}

/** D-29: what happens when the visit does not take place on video. */
export const VIDEO_CALLBACK_NOTE = 'Khi buổi khám video lỗi hoặc không diễn ra, khoa sẽ gọi điện lại cho gia đình.'

/**
 * D-28, HZ-65 (M4-L13): only when the token response carries `e2ee`. Until OQ-029 closes it must not say or imply that
 * the server cannot read the media: the hospital's API issues and keeps the key (ADR-018 proposal). Wording: proposal,
 * pending PO + khoa + pháp chế.
 */
export const VIDEO_E2EE_LABEL = {
  title: 'Mã hóa đầu cuối (thử nghiệm)',
  body: 'Hình và tiếng được mã hóa bằng khóa do máy chủ của bệnh viện cấp và lưu giữ.',
}

export interface RoomParticipant {
  name: string
  role: string
  basis: string
}

/**
 * One line of the "người trong phòng" list from what the server signed into the token (D-21, D-35): attributes the
 * client cannot set (`canUpdateOwnMetadata: false`). Missing or unknown values say so instead of guessing.
 */
export function roomParticipant(name: string | undefined, attributes: Readonly<Record<string, string>> = {}) {
  const { role = '', accessBasis = '' } = attributes
  return {
    name: name?.trim() || 'Không rõ tên',
    role: Object.hasOwn(roleLabel, role) ? roleLabel[role as Role] : 'Không rõ vai trò',
    basis: Object.hasOwn(accessBasisLabel, accessBasis) ? accessBasisLabel[accessBasis] : 'Không rõ căn cứ truy cập',
  } satisfies RoomParticipant
}

export interface CallPerson {
  identity: string
  name?: string
  /** Signed into the ticket by the server, see `roomParticipant`. */
  attributes: Readonly<Record<string, string>>
  isLocal: boolean
}

/** A running call as the room screens see it; web and app each have one adapter that fills it (ADR-019). */
export interface CallState<Source = unknown> {
  connected: boolean
  /** Everyone in the room, the own person included. */
  people: CallPerson[]
  /** `source` goes to the adapter's camera view as is. */
  otherCameras: { id: string; source: Source }[]
  ownCamera?: { id: string; source: Source }
  micOn: boolean
  cameraOn: boolean
  /** Both reject when the device is refused or missing. */
  setMic(on: boolean): Promise<void>
  setCamera(on: boolean): Promise<void>
}

/** What stopped, or tried to stop, a call on the room screen (web and app). */
export type RoomEvent =
  /** Token refused; `reason` from the error envelope or the local window check, none for 404, 503 or no network. */
  | { type: 'denied'; reason?: string }
  /** Connecting failed, or the camera/micro did. */
  | { type: 'error'; error: unknown }
  /** The call ended; `roomClosed`: because the server closed the room. */
  | { type: 'disconnected'; roomClosed: boolean }
  | { type: 'encryption' }
  | { type: 'encryptionSetup' }

/** `stay`: a camera/micro problem, the person stays in the room; otherwise the message that replaces the call. */
export type RoomOutcome = { stay: true } | ({ stay: false } & VideoDeniedMessage)

// getUserMedia names. Not `MediaDeviceFailure.getFailure`: it answers `Other` for any named error, a lost connection too.
const DEVICE_ERRORS = new Set([
  'NotAllowedError',
  'PermissionDeniedError',
  'NotFoundError',
  'DevicesNotFoundError',
  'NotReadableError',
  'TrackStartError',
  'OverconstrainedError',
  'SecurityError',
  'AbortError',
])
// WebRTC on React Native rejects with a MediaStreamError, which is no `Error`.
const isDeviceError = (e: unknown) => !(e instanceof Error) || DEVICE_ERRORS.has(e.name)

const RETRY = 'Kết nối tới phòng khám video bị gián đoạn. Bấm "Vào lại phòng" để thử lại.'

// Wording: proposal, pending khoa.
const ENDED: Partial<Record<AppointmentStatusValue, { title: string; body: string }>> = {
  hoanTat: { title: 'Buổi khám đã hoàn tất', body: 'Khoa đã ghi nhận buổi khám này là đã xong.' },
  huy: { title: 'Lịch hẹn đã hủy', body: 'Phòng khám video của lịch hẹn này không mở nữa.' },
}
const CLOSED = { title: 'Phòng khám video đã đóng', body: 'Khoa đã đóng phòng này. Nếu buổi khám chưa xong, gọi khoa.' }

/**
 * What the room screen shows after `event`, given the appointment status read last (HZ-63, HZ-66); without a status
 * only `stay` matters. A visit that is over says so whatever cut the call: the server deletes the room when it is
 * completed or cancelled.
 */
export function roomOutcome(event: RoomEvent, status?: AppointmentStatusValue): RoomOutcome {
  if (event.type === 'error' && isDeviceError(event.error)) return { stay: true }
  const denied = videoDeniedMessage({
    details: event.type === 'denied' && event.reason ? [{ path: 'reason', code: event.reason }] : [],
  })
  const say = (m?: { title: string; body: string }): RoomOutcome => ({ stay: false, ...denied, ...m })
  const ended = status && ENDED[status]
  if (ended) return say(ended)
  switch (event.type) {
    case 'denied':
      return say()
    case 'disconnected':
      return say(event.roomClosed ? CLOSED : { title: 'Mất kết nối phòng khám video', body: RETRY })
    case 'encryption':
      return say({ title: 'Lỗi mã hóa phòng khám video', body: RETRY })
    case 'encryptionSetup':
      return say({ title: 'Không bật được mã hóa cho phòng khám video', body: RETRY })
    default:
      return say({ title: 'Không kết nối được phòng khám video', body: RETRY })
  }
}
