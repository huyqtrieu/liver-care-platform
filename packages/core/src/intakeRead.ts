import type { AiStatus, ScanStatus } from '@liver-care/contracts'
import { type DocumentTone, documentStatus } from './documentStatus.ts'

/**
 * FR-402, FR-406, FR-407 web intake on the real API (M3.12b, GAP-20): the sheet is read only through upload,
 * `POST /v1/documents/:id/extract` and `GET /v1/documents/:id/extraction` — no OCR in the web tier. This maps the
 * document's state and the last refusal of `extract` to what the intake shows and allows. Wording: proposal.
 */

/** Why `extract` said no, from the error envelope (gate order 503 → 401 → 403 scope → 403 consent → 409 → 429). */
export type ExtractRefusal =
  | { kind: 'aiOff' }
  | { kind: 'noConsent' }
  | { kind: 'denied' }
  | { kind: 'rateLimited'; retryAt: number }
  /** 409: the document moved on (not clean yet, or already reading); reload it, nothing to say. */
  | { kind: 'stale' }
  | { kind: 'error' }

// Only when the api sent no `retryAfter`.
const DEFAULT_RETRY_S = 60

export function extractRefusal(e: { status: number; code?: string; retryAfter?: number }, now: number): ExtractRefusal {
  if (e.status === 503) return { kind: 'aiOff' }
  if (e.status === 403) return e.code === 'CONSENT_REQUIRED' ? { kind: 'noConsent' } : { kind: 'denied' }
  if (e.status === 409) return { kind: 'stale' }
  if (e.status === 429) return { kind: 'rateLimited', retryAt: now + (e.retryAfter ?? DEFAULT_RETRY_S) * 1000 }
  return { kind: 'error' }
}

export interface IntakeRead {
  label: string
  tone: DocumentTone
  /** Why reading stopped, for staff. */
  note?: string
  /** Lead to the FR-408 manual entry form (M3.14). */
  manualEntry: boolean
  /** A (re-)read may be requested now (`none`, `failed`, `rejected` on the api). */
  canRead: boolean
  /** The document is still changing on the server: poll it. */
  poll: boolean
  /** `GET /extraction` holds values waiting for (or past) review. */
  showValues: boolean
}

/** After a clean scan the worker reads by itself when `aiReading` is granted; asking too would read twice. */
export const AUTO_READ_WAIT_MS = 15_000

const READABLE: ReadonlySet<AiStatus> = new Set(['none', 'failed', 'rejected'])

const waitText = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return s < 60 ? `${s} giây` : `${Math.ceil(s / 60)} phút`
}

/**
 * `cleanSeenAt`: when this screen saw a document it uploaded turn clean (unset for older documents), so the intake
 * waits for the automatic read before offering one. `now` and `cleanSeenAt` are browser clock ms.
 */
export function intakeRead(
  doc: { scanStatus: ScanStatus; ai: AiStatus },
  refusal: ExtractRefusal | undefined,
  now: number,
  cleanSeenAt?: number,
): IntakeRead {
  const s = documentStatus(doc)
  const clean = doc.scanStatus === 'clean'
  const base: IntakeRead = {
    label: s.label,
    tone: s.tone,
    manualEntry: s.manualEntry,
    canRead: false,
    poll: s.busy,
    showValues: clean && (doc.ai === 'extracted' || doc.ai === 'approved'),
  }
  if (!clean || !READABLE.has(doc.ai)) return base
  switch (refusal?.kind) {
    case 'aiOff':
      return {
        ...base,
        label: 'Dịch vụ đọc tài liệu tạm ngừng',
        tone: 'warn',
        note: 'Dịch vụ đọc tài liệu tạm ngừng. Nhập tay kết quả từ tệp gốc, hoặc yêu cầu đọc lại sau.',
        manualEntry: true,
        canRead: true,
      }
    case 'noConsent':
      return {
        ...base,
        label: 'Chưa có đồng ý cho AI đọc',
        tone: 'warn',
        note: 'Người bệnh chưa đồng ý (hoặc đã rút đồng ý) cho AI đọc tài liệu. Nhập tay kết quả từ tệp gốc.',
        manualEntry: true,
      }
    case 'denied':
      return { ...base, note: 'Bạn không có quyền yêu cầu AI đọc tài liệu của hồ sơ này.' }
    case 'rateLimited': {
      const left = refusal.retryAt - now
      if (left <= 0) return { ...base, canRead: true }
      return {
        ...base,
        label: 'Tạm hết lượt yêu cầu đọc',
        tone: 'warn',
        note: `Đã đạt giới hạn yêu cầu AI đọc trong 1 giờ. Thử lại sau ${waitText(left)}, hoặc nhập tay kết quả.`,
        manualEntry: true,
      }
    }
    case 'error':
      return { ...base, note: 'Không gửi được yêu cầu đọc. Thử lại.', canRead: true }
  }
  if (doc.ai === 'none' && cleanSeenAt !== undefined && now - cleanSeenAt < AUTO_READ_WAIT_MS)
    return { ...base, label: 'Chờ AI đọc', poll: true }
  return { ...base, canRead: true }
}
