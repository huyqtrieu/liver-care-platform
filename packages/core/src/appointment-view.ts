/*
 * Staff appointment screens on the real API (M4-L8; FR-601, FR-602; D-08, D-17; HZ-66): Vietnam calendar days for
 * filters and booking, and the words for a refused write. Safety logic: sign-off by khoa pending (gate before
 * UAT M7).
 */

const DAY_MS = 86_400_000
// Vietnam is UTC+7 with no DST (same shift as appointmentTimeVn in video-window.ts).
const VN_OFFSET_MS = 7 * 3_600_000

/** `YYYY-MM-DD` of the Vietnam calendar day that holds `at`, whatever the device time zone. */
export const vnDateKey = (at: number | string) =>
  new Date((typeof at === 'number' ? at : Date.parse(at)) + VN_OFFSET_MS).toISOString().slice(0, 10)

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
/** `T4 16/12` of a `YYYY-MM-DD` key (booking day chips), read from the key so the device time zone never shifts it. */
export const vnDayLabel = (dateKey: string) =>
  `${WEEKDAY[new Date(`${dateKey}T00:00:00Z`).getUTCDay()]} ${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`

/** UTC ISO instant of `HH:mm` Vietnam time on the Vietnam day `dateKey` (booking form). */
export const vnInstant = (dateKey: string, hhmm: string) =>
  new Date(Date.parse(`${dateKey}T${hhmm}:00.000Z`) - VN_OFFSET_MS).toISOString()

/** `from` (inclusive) and `to` (exclusive) of the Vietnam day `days` after the one holding `now`, as the API reads them. */
export function vnDayRange(now: number, days = 0): { from: string; to: string } {
  const from = vnInstant(vnDateKey(now + days * DAY_MS), '00:00')
  return { from, to: new Date(Date.parse(from) + DAY_MS).toISOString() }
}

export interface AppointmentWriteError {
  text: string
  /** The list is stale: reload it before the person tries again. */
  reload: boolean
}

/** Words for a refused create or status change (`status`/`code` of the API error envelope; no status = no network). */
export function appointmentWriteError(e: { status?: number; code?: string }): AppointmentWriteError {
  if (e.code === 'VERSION_CONFLICT')
    return {
      text: 'Lịch hẹn vừa được người khác thay đổi. Danh sách đã tải lại, xem lại rồi thao tác lại.',
      reload: true,
    }
  if (e.code === 'INVALID_TRANSITION')
    return {
      text: 'Không chuyển được trạng thái này: lịch đã đổi trạng thái hoặc chưa tới giờ hẹn. Danh sách đã tải lại.',
      reload: true,
    }
  if (e.status === 400) return { text: 'Thông tin chưa hợp lệ. Hủy lịch cần nhập lý do.', reload: false }
  if (e.status === 403) return { text: 'Bạn không có quyền thao tác với lịch hẹn của hồ sơ này.', reload: false }
  if (e.status === 404) return { text: 'Không tìm thấy lịch hẹn hoặc hồ sơ. Danh sách đã tải lại.', reload: true }
  // No answer (502–504: the web BFF got none): the write may be saved, so the person must see the list first (HZ-66).
  if (e.status === undefined || (e.status >= 502 && e.status <= 504))
    return {
      text: 'Không kết nối được máy chủ, chưa rõ thao tác đã được lưu chưa. Xem lại lịch hẹn trước khi thử lại.',
      reload: true,
    }
  return { text: 'Có lỗi khi lưu lịch hẹn. Thử lại.', reload: false }
}
