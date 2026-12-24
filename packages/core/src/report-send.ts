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

/**
 * How long a family waits before the app speaks up again (FR-206, FR-1203; OQ-108, HZ-72, HZ-73). Not approved: values
 * for dev and test until khoa decides; `ops:alert-predeploy` answers `familyWait` until `approved`.
 */
export const FAMILY_WAIT = { approved: false as boolean, ackMin: 10, unsentMin: 2, staleHours: 24 }

export interface WaitState {
  kind: 'emergency' | 'callNow' | 'safety' | 'stale'
  /** Somebody pressed "Đã nhận". It may be a slip, so it never takes the 115 advice away. */
  seen: boolean
  lead: string
  action: string
}
type Waitable = Pick<
  SymptomReport,
  'severity' | 'callNow' | 'noSymptoms' | 'receivedAt' | 'acknowledgedAt' | 'handledAt'
>

/** Danger or unclassified, and nobody wrote down what was done. */
export const isWaiting = (r: Waitable) =>
  !r.handledAt && !r.noSymptoms && (r.severity === 'danger' || r.severity === null)

/**
 * What to add for a stored report that still waits; `now` is server time. "Chưa thấy", never "chưa có ai": a phone
 * without a network cannot know (HZ-03).
 */
export function waitState(r: Waitable, now: number, when: (iso: string) => string): WaitState | undefined {
  if (!isWaiting(r)) return undefined
  const waited = now - Date.parse(r.receivedAt)
  const seen = !!r.acknowledgedAt
  if (waited >= FAMILY_WAIT.staleHours * 3600_000)
    return {
      kind: 'stale',
      seen,
      lead: `Báo cáo lúc ${when(r.receivedAt)} chưa có kết quả xử lý.`,
      action: 'Dấu hiệu nặng: gọi 115 ngay. Còn dấu hiệu khác thì gọi khoa hoặc gửi báo cáo mới.',
    }
  if (!seen && waited < FAMILY_WAIT.ackMin * 60_000) return undefined
  if (r.severity === null)
    return {
      kind: 'safety',
      seen,
      lead: 'Khoa chưa xử lý báo cáo này.',
      action: 'Dấu hiệu nặng: gọi 115. Không thì gọi khoa.',
    }
  const lead = r.acknowledgedAt ? `Khoa đã xem lúc ${when(r.acknowledgedAt)}.` : 'Chưa thấy khoa nhận báo cáo.'
  if (!r.callNow)
    return {
      kind: 'emergency',
      seen,
      lead,
      action: seen ? 'Vẫn gọi 115 hoặc đến cấp cứu ngay.' : 'Không chờ khoa: gọi 115 hoặc đến cấp cứu ngay.',
    }
  return {
    kind: 'callNow',
    seen,
    lead,
    action: seen ? 'Chưa ai gọi lại thì gọi khoa.' : 'Gọi khoa ngay. Không gọi được thì đến cấp cứu gần nhất.',
  }
}

const WAIT_ORDER = ['emergency', 'callNow', 'safety', 'stale']

/**
 * The one report of a child to put on the bar (M5-R1b). By what it says, not by severity: an old report nobody closed
 * must not hide today's. Then the one nobody took, then the newest.
 */
export function pickWaiting<R extends Waitable>(
  reports: readonly R[],
  now: number,
  when: (iso: string) => string,
): { report: R; wait: WaitState } | undefined {
  return reports
    .flatMap((report) => {
      const wait = waitState(report, now, when)
      return wait ? [{ report, wait }] : []
    })
    .sort(
      (a, b) =>
        WAIT_ORDER.indexOf(a.wait.kind) - WAIT_ORDER.indexOf(b.wait.kind) ||
        Number(a.wait.seen) - Number(b.wait.seen) ||
        Date.parse(b.report.receivedAt) - Date.parse(a.report.receivedAt),
    )[0]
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
