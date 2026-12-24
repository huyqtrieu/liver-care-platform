import type { AiStatus, ScanStatus } from '@liver-care/contracts'

/**
 * FR-1103, SRS 4.1c, HZ-62 (M3.12): what a document's two state axes tell staff and the uploader, and which actions
 * each state allows. Shared by the web Results tab and the mobile upload screens (M3.15). Wording: proposal.
 */
export type DocumentTone = 'neutral' | 'ok' | 'warn' | 'danger'
export interface DocumentStatus {
  label: string
  tone: DocumentTone
  /** Presigned GET exists only for a clean file (FR-1104; otherwise 409 `DOCUMENT_NOT_CLEAN`). */
  canView: boolean
  /** `failed → pending` is the only rescan transition (otherwise 409 `INVALID_TRANSITION`). */
  canRescan: boolean
  /** HZ-62: the values must be typed in by hand (FR-408), nobody else will read this sheet. */
  manualEntry: boolean
  /** Still changing on the server: the screen polls while any document is busy. */
  busy: boolean
}

const SCAN: Record<Exclude<ScanStatus, 'clean'>, DocumentStatus> = {
  pending: {
    label: 'Đang quét virus',
    tone: 'neutral',
    canView: false,
    canRescan: false,
    manualEntry: false,
    busy: true,
  },
  infected: {
    label: 'Tệp nhiễm virus — đã xóa',
    tone: 'danger',
    canView: false,
    canRescan: false,
    manualEntry: false,
    busy: false,
  },
  failed: {
    label: 'Quét lỗi — quét lại',
    tone: 'warn',
    canView: false,
    canRescan: true,
    manualEntry: false,
    busy: false,
  },
}

const AI: Record<AiStatus, { label: string; tone: DocumentTone; manualEntry?: boolean; busy?: boolean }> = {
  none: { label: 'Chưa đọc', tone: 'neutral' },
  reading: { label: 'AI đang đọc', tone: 'neutral', busy: true },
  extracted: { label: 'Chờ duyệt', tone: 'warn' },
  approved: { label: 'Đã duyệt', tone: 'ok' },
  rejected: { label: 'Đã bỏ kết quả AI', tone: 'neutral' },
  failed: { label: 'AI không đọc được — nhập tay', tone: 'warn', manualEntry: true },
}

/** Scan axis first: until the file is clean the AI axis stays `none` and says nothing. */
export function documentStatus(doc: { scanStatus: ScanStatus; ai: AiStatus }): DocumentStatus {
  if (doc.scanStatus !== 'clean') return SCAN[doc.scanStatus]
  const ai = AI[doc.ai]
  return {
    label: ai.label,
    tone: ai.tone,
    canView: true,
    canRescan: false,
    manualEntry: ai.manualEntry ?? false,
    busy: ai.busy ?? false,
  }
}
