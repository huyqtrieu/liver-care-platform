import type {
  AlertDetail,
  AlertListItem,
  AlertResult,
  AlertSend,
  AlertSummary,
  ReviewOutcome,
  SymptomQueueItem,
  SymptomReportDetail,
} from '@liver-care/contracts'
import { symptomLabel } from './labels.ts'

/*
 * What staff read on the alert screens, shared by web and app (M5-L8a, L8b, L9a, L9b; FR-205, FR-1207, FR-1702).
 * Wording and safety logic (HZ-01, HZ-52, HZ-60, HZ-67, HZ-68): proposals, sign-off by khoa pending.
 */

/** One line of the alert's history for a hand-over to push or SMS (M5-L19). "Đã nhận" would sound like a person did. */
export function sendLine({ channel, handed, failed }: Pick<AlertSend, 'channel' | 'handed' | 'failed'>): string {
  const what = channel === 'sms' ? 'SMS' : 'Thông báo đẩy'
  if (!handed) return `${what}: không gửi được cho ai (${failed} người)`
  return `${what}: đã gửi cho ${handed} người${failed ? `, không gửi được cho ${failed} người` : ''}`
}

export const reviewOutcomeLabel: Record<ReviewOutcome, string> = {
  daGoiGiaDinh: 'Đã gọi gia đình',
  huongDanDenVien: 'Đã hướng dẫn đến viện',
  khongLienLacDuoc: 'Không liên lạc được',
}
/** `khongLienLacDuoc` is recorded and closes nothing (D-14). */
export const closesReport = (outcome: ReviewOutcome | undefined): boolean => outcome !== 'khongLienLacDuoc'

export const levelLabel: Record<'team' | 'onDuty' | 'head', string> = {
  team: 'Nhóm điều trị',
  onDuty: 'Bác sĩ trực',
  head: 'Trưởng khoa',
}

export interface HistoryLine {
  at: string
  text: string
  /** Nobody was reached by this one: shown in red. */
  failed?: boolean
}
/** What happened to a report, oldest first, whoever or whatever did it: steps, push and SMS, acknowledgement, results. */
export function alertHistory(d: AlertDetail | SymptomReportDetail): HistoryLine[] {
  const lines: HistoryLine[] = []
  if ('escalations' in d) {
    for (const { at, target, recipientCount } of d.escalations)
      lines.push({
        at,
        text: recipientCount
          ? `chuyển tới ${levelLabel[target].toLowerCase()} (${recipientCount} người)`
          : `${levelLabel[target]} không có ai nhận được`,
      })
    for (const send of d.sends) lines.push({ at: send.at, text: sendLine(send), failed: !send.handed })
    if (d.acknowledgement) lines.push({ at: d.acknowledgement.at, text: `${d.acknowledgement.by} đã nhận` })
  }
  for (const { at, by, outcome } of d.reviews)
    lines.push({ at, text: `${by}, ${outcome ? reviewOutcomeLabel[outcome] : 'đã đọc'}` })
  // Stable: lines of the same moment keep the order above.
  return lines.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

const MIN = 60_000
/** `12 phút`, `3 giờ 5 phút`, `2 ngày 4 giờ`: how long something has waited, never negative. */
export function waitedFor(since: string, now: number): string {
  const min = Math.max(0, Math.floor((now - Date.parse(since)) / MIN))
  if (min < 60) return `${min} phút`
  const hours = Math.floor(min / 60)
  if (hours < 24) return min % 60 ? `${hours} giờ ${min % 60} phút` : `${hours} giờ`
  return hours % 24 ? `${Math.floor(hours / 24)} ngày ${hours % 24} giờ` : `${Math.floor(hours / 24)} ngày`
}

/** What the family reported, in one line; an unclassified report says so instead of looking harmless (HZ-70). */
export const reportSummary = (r: Pick<SymptomQueueItem, 'severity' | 'reasons' | 'symptoms'>): string => {
  const signs = r.symptoms.map((k) => symptomLabel[k]).join(', ')
  if (r.severity === null) return signs ? `Chưa phân loại. Gia đình ghi: ${signs}` : 'Chưa phân loại'
  return r.reasons.length ? r.reasons.join('. ') : signs || 'Không ghi nhận triệu chứng'
}

export interface AlertState {
  text: string
  tone: 'danger' | 'caution' | 'muted'
}

/** One line on where an alert stands, the most urgent fact first. */
export function alertState(a: AlertResult, now: number): AlertState {
  if (a.status === 'resolved') return { text: 'Đã xử lý', tone: 'muted' }
  if (a.acknowledgement) {
    const { by, at, stillResponsible } = a.acknowledgement
    if (!stillResponsible)
      return { text: `${by} đã nhận nhưng không còn phụ trách, cần người khác xử lý`, tone: 'danger' }
    return { text: `${by} đã nhận ${waitedFor(at, now)} trước, chưa xử lý`, tone: 'caution' }
  }
  const waited = waitedFor(a.receivedAt, now)
  if (a.exhausted) return { text: `Chưa ai nhận sau ${waited}, đã báo hết các mức: cần gọi điện`, tone: 'danger' }
  if (a.overdue) return { text: `Chưa ai nhận sau ${waited}, đang ở mức ${a.level}`, tone: 'danger' }
  return { text: `Chưa ai nhận, đã chờ ${waited}`, tone: 'danger' }
}

/** Problems with the alert system itself or with alerts nobody looks after, worst first (HZ-52, HZ-67, HZ-68, HZ-70). */
export function alertBanners(s: AlertSummary): AlertState[] {
  const banners: (AlertState | false)[] = [
    s.exhausted > 0 && {
      text: `${s.exhausted} cảnh báo Nguy hiểm đã báo hết các mức mà chưa ai nhận. Gọi điện cho người phụ trách.`,
      tone: 'danger',
    },
    s.unattended > 0 && {
      text: `${s.unattended} cảnh báo có người nhận nhưng người đó không còn phụ trách. Cần người khác xử lý.`,
      tone: 'danger',
    },
    s.unclassifiedReports > 0 && {
      text: `${s.unclassifiedReports} báo cáo chưa được phân loại. Có thể có dấu hiệu nguy hiểm, cần đọc từng báo cáo.`,
      tone: 'danger',
    },
    !s.policyConfigured && {
      text: 'Chưa cấu hình thời gian chờ và lịch trực: cảnh báo không tự báo lên mức trên. Theo dõi danh sách này thường xuyên.',
      tone: 'caution',
    },
    s.policyConfigured &&
      !s.rotaCoversNow && { text: 'Lịch trực không có ai lúc này: mức bác sĩ trực sẽ bị bỏ qua.', tone: 'caution' },
    s.stalled > 0 && {
      text: 'Hệ thống tự báo lên mức trên đang ngừng. Báo bộ phận kỹ thuật và tự theo dõi các ca chưa ai nhận.',
      tone: 'danger',
    },
  ]
  return banners.filter((b) => b !== false)
}

/** Open alerts not on the last list: the reason to play the sound (D-18). The first list never rings. */
export const newOpenAlerts = (seen: ReadonlySet<string> | undefined, open: readonly Pick<AlertListItem, 'id'>[]) =>
  seen ? open.filter((a) => !seen.has(a.id)).length : 0

/** Words for a refused acknowledgement (`ack`) or result (`review`); no status = no answer, so it may or may not be saved. */
export function alertWriteError(e: { status?: number; code?: string }, step: 'ack' | 'review'): string {
  if (e.code === 'INVALID_TRANSITION')
    return step === 'ack'
      ? 'Người khác đã xử lý xong cảnh báo này, không cần nhận nữa. Đã tải lại.'
      : 'Chưa ghi được kết quả: cảnh báo chưa có ai nhận, hoặc người khác đã ghi kết quả rồi. Đã tải lại, xem trạng thái mới.'
  if (e.status === 400) return 'Chọn kết quả xử lý trước khi lưu.'
  if (e.status === 403 || e.status === 404) return 'Bạn không còn quyền với cảnh báo này. Danh sách đã tải lại.'
  if (!e.status || e.status >= 500)
    return 'Chưa rõ đã ghi nhận chưa vì không có trả lời từ máy chủ. Xem lại trạng thái trước khi bấm lại.'
  return 'Chưa ghi nhận được. Thử lại.'
}
