/*
 * Every sentence that leaves the server or stands in the notification list (M5-L16a, L17b, L19; D-29, FR-1204, NFR-019).
 * Wording: proposal, waiting PO + legal (G6, OQ-071). Nothing here takes an argument, so nothing about a patient can
 * get in.
 */

export type NotificationKind = 'dangerAlert' | 'reportSeen' | 'appointmentChanged' | 'resultsReady' | 'documentRejected'

/** One text for every kind: whether the kind may be told to Expo, Google and Apple is open (OQ-031). */
export const pushText = {
  title: 'Thông báo mới',
  body: 'Có thông báo mới cần xem. Mở ứng dụng để xem chi tiết.',
} as const

/** Danger alerts to staff only (FR-1206). No accents: one SMS segment. No link, no name, no id. */
export const alertSms = 'Co thong bao khan can xem ngay. Mo ung dung nhan vien, hoac goi khoa.'

/** The list inside the app, read after signing in; still no names and no values. */
export const inboxText: Record<Exclude<NotificationKind, 'dangerAlert'>, string> = {
  reportSeen: 'Khoa đã xử lý báo cáo triệu chứng bạn gửi',
  appointmentChanged: 'Lịch hẹn có thay đổi',
  resultsReady: 'Có kết quả mới đã được khoa duyệt',
  documentRejected: 'Một tệp bạn tải lên không nhận được, cần tải lại bản khác',
}
