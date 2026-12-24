import type { SymptomReport } from '@liver-care/contracts'

/*
 * What the family app says after sending a symptom report (M5-L10b; FR-201, FR-203, FR-206; HZ-03, HZ-40, HZ-70).
 * Safety logic and wording: proposals, sign-off by khoa pending (G9). It never says more than the server confirmed.
 */

export type SendState = 'sending' | 'stored' | 'notStored' | 'unknown'

/** Statuses the server answers before it stores anything. Every other failure may have been stored. */
const NOT_STORED = new Set([400, 401, 403, 404, 429, 503])
/** `maybeStored`: an earlier try of the same report got no answer, so a refusal now says nothing about that one. */
export const sendFailure = (e: { status?: number }, maybeStored = false): 'notStored' | 'unknown' =>
  !maybeStored && e.status !== undefined && NOT_STORED.has(e.status) ? 'notStored' : 'unknown'

export const sendStateText: Record<SendState, string> = {
  sending: 'Đang gửi…',
  stored: 'Đã gửi tới hệ thống của khoa, chưa có người xem.',
  notStored: 'Chưa gửi được. Khoa CHƯA nhận báo cáo này.',
  unknown: 'Chưa rõ đã gửi được chưa. Bấm gửi lại: nếu đã nhận rồi, hệ thống không ghi thêm lần nữa.',
}

/** Where a stored report stands. "Đã xem" and "đã xử lý" only from what the server recorded (HZ-03). */
export function receiptText(
  r: Pick<SymptomReport, 'acknowledgedAt' | 'handledAt' | 'noSymptoms'>,
  when: (iso: string) => string,
): string {
  if (r.handledAt) return `Khoa đã xử lý lúc ${when(r.handledAt)}.`
  if (r.acknowledgedAt) return `Khoa đã xem lúc ${when(r.acknowledgedAt)}.`
  // FR-204: it never enters the review queue, so waiting for somebody to read it would be a false hope.
  if (r.noSymptoms) return 'Đã lưu trong hồ sơ. Báo cáo không có triệu chứng không vào danh sách chờ của khoa.'
  return sendStateText.stored
}

/** What to do now. `safety` = no result to trust: show the 115 signs and the call button instead of a severity. */
export type Guidance = 'emergency' | 'callNow' | 'watch' | 'noted' | 'safety'

export function guidanceOf(report: Pick<SymptomReport, 'severity' | 'callNow'> | undefined): Guidance {
  if (!report || report.severity === null) return 'safety'
  if (report.severity === 'danger') return report.callNow ? 'callNow' : 'emergency'
  return report.severity === 'caution' ? 'watch' : 'noted'
}

/** A resend is the same report only while the record and the content are the same (D-06, HZ-71). */
export interface Attempt {
  key: string
  at: string
  fingerprint: string
}
export function attemptFor(
  previous: Attempt | undefined,
  patientId: string,
  content: unknown,
  fresh: { key: string; at: string },
): Attempt {
  const fingerprint = JSON.stringify([patientId, content])
  return previous?.fingerprint === fingerprint ? previous : { ...fresh, fingerprint }
}
