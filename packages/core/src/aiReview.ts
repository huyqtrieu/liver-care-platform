/**
 * FR-404, FR-405, FR-409 AI review on the real API (M3.13; GAP-06, GAP-07; HZ-05, HZ-06, HZ-18, HZ-22): what each
 * read value needs before it may be approved, the identity verdict the screen shows, and the decisions body. The api
 * checks the same rules again (M3.11); this only keeps a reviewer from sending a bad decision. Wording: proposal.
 */
import type {
  DocumentExtraction,
  ExtractedValue,
  IdentityReview,
  LabUnit,
  ReviewDecisionBody,
} from '@liver-care/contracts'
import { vnDay } from './format.ts'
import { dialysisAsked, parseSampledAt } from './labEntry.ts'
import { type LabKey, labMeta } from './labs.ts'
import { LAB_PLAUSIBLE_RANGES, type LabPlausibleRange, labUnitOptions, normalizeLabValue } from './labUnits.ts'

/** Nothing is decided by default (GAP-06): every row starts undecided, a unit is never prefilled (HZ-05). */
export interface AiReviewRowDraft {
  decision?: 'approve' | 'reject'
  unit?: LabUnit
  dialysis?: boolean
  outOfRangeConfirmed: boolean
}

export interface AiReviewDraft {
  rows: Readonly<Record<string, AiReviewRowDraft>>
  /** dd/mm/yyyy; starts as the sheet's printed date, a suggestion the reviewer confirms (HZ-04), never the upload date. */
  sampledAt: string
  sampledAtConfirmed: boolean
  identityConfirmed: boolean
}

export type AiReviewRowField = 'decision' | 'unit' | 'dialysis' | 'outOfRangeConfirmed'

export interface AiReviewRowCheck {
  unitOptions: LabUnit[]
  /** FR-405 confidence < 0.8, as the server flagged it. */
  lowConfidence: boolean
  /** D6: PELD/MELD input, flagged whatever the confidence (đề xuất, chờ khoa). */
  scoreInput: boolean
  /** Approval is possible at all: a number was read and the key is in the catalogue. */
  approvable: boolean
  /** The approve choice is enabled: approvable and a unit is picked. */
  canApprove: boolean
  dialysisAsked: boolean
  confirmAsked: boolean
  /** Stored value and unit (FR-409), once a unit is picked. */
  preview?: { value: number; unit: LabUnit }
  errors: Partial<Record<AiReviewRowField, string>>
}

export interface IdentityBanner {
  tone: 'ok' | 'tick' | 'blocked'
  title: string
  /** "CON BÀ …" sheets (D26): the sheet names only the mother/caregiver. */
  parentOnly: boolean
  /** Other records of that mother/caregiver in the reviewer's scope, by name. */
  siblings: { id: string; code: string; name: string; dob: string }[]
  /** The rest, only counted ("+ n hồ sơ khác"). */
  othersOutOfScope: number
  /** The count could not be made: treated as several records (blocked). */
  undetermined: boolean
}

export interface AiReviewCheck {
  rows: Record<string, AiReviewRowCheck>
  identity: IdentityBanner
  sampledAt?: string
  errors: { sampledAt?: string; sampledAtConfirmed?: string; identityConfirmed?: string; decisions?: string }
  approving: number
  rejecting: number
  /** Set only when there is no error. */
  body?: ReviewDecisionBody
}

const MESSAGE = {
  unit: 'Chọn đơn vị in trên phiếu.',
  dialysis: 'Chọn có hay không lọc máu.',
  outOfRangeConfirmed: 'Giá trị ngoài miền hợp lý: xác nhận đã đối chiếu phiếu gốc.',
  notNumber: 'Không đọc được số: chỉ có thể hủy giá trị này.',
  sampledAt: 'Nhập ngày lấy mẫu dạng ngày/tháng/năm, không sau hôm nay.',
  sampledAtConfirmed: 'Xác nhận ngày lấy mẫu đã đối chiếu với phiếu gốc.',
  identityConfirmed: 'Xác nhận đã đối chiếu họ tên, ngày sinh trên phiếu gốc.',
  identityBlocked: 'Danh tính trên phiếu không khớp hồ sơ: không duyệt được giá trị nào.',
  decisions: 'Chọn duyệt hoặc hủy ít nhất một giá trị.',
} as const

/** YYYY-MM-DD → dd/mm/yyyy, for the suggested sample date. */
export const isoToDayText = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')

export function initAiReviewDraft(x: Pick<DocumentExtraction, 'values' | 'sheetDate'>): AiReviewDraft {
  return {
    rows: Object.fromEntries(
      x.values.filter((v) => v.decision === 'pending').map((v) => [v.id, { outOfRangeConfirmed: false }]),
    ),
    sampledAt: isoToDayText(x.sheetDate),
    sampledAtConfirmed: false,
    identityConfirmed: false,
  }
}

/** HZ-18 verdict of the server; no verdict (no current read) is treated as blocked. */
export function identityBanner(c: IdentityReview | null): IdentityBanner {
  const po = c?.parentOnly ?? null
  const base = {
    parentOnly: c?.nameVia === 'parent',
    siblings: po?.siblings ?? [],
    othersOutOfScope: po?.othersOutOfScope ?? 0,
    undetermined: po?.undetermined ?? false,
  }
  if (!c) return { ...base, tone: 'blocked', title: 'Chưa có kết quả đối chiếu danh tính: không duyệt được.' }
  if (c.blocked)
    return {
      ...base,
      tone: 'blocked',
      title: base.parentOnly
        ? 'Phiếu chỉ khớp tên mẹ, người chăm sóc này có nhiều hồ sơ: không duyệt được.'
        : 'Phiếu không đúng người bệnh này: không duyệt được.',
    }
  if (c.needsTick)
    return {
      ...base,
      tone: 'tick',
      title: base.parentOnly
        ? 'Phiếu chỉ khớp tên mẹ, không có ngày sinh hoặc mã: đối chiếu bản gốc trước khi duyệt.'
        : 'Phiếu thiếu ngày sinh hoặc mã: đối chiếu bản gốc trước khi duyệt.',
    }
  return { ...base, tone: 'ok', title: 'Họ tên và ngày sinh hoặc mã trên phiếu khớp hồ sơ.' }
}

export function checkAiReviewRow(
  v: ExtractedValue,
  d: AiReviewRowDraft,
  dob: string,
  sampledAt: string | undefined,
  opts: { ranges?: Readonly<Partial<Record<LabKey, LabPlausibleRange>>>; serverAskedConfirm?: boolean } = {},
): AiReviewRowCheck {
  const known = v.key in labMeta
  const key = v.key as LabKey
  const unitOptions = known ? labUnitOptions(key) : []
  const approvable = known && v.value !== null
  const unitOk = !!d.unit && unitOptions.includes(d.unit)
  const asked = known && !!sampledAt && dialysisAsked(key, dob, sampledAt)
  const n = approvable && unitOk ? normalizeLabValue(key, v.value as number, d.unit, opts.ranges) : undefined
  const confirmAsked = !!n?.ok && (n.needsConfirmation || !!opts.serverAskedConfirm)
  const errors: AiReviewRowCheck['errors'] = {}
  if (d.decision === 'approve') {
    if (!approvable) errors.decision = MESSAGE.notNumber
    else if (!unitOk) errors.unit = MESSAGE.unit
    if (asked && d.dialysis === undefined) errors.dialysis = MESSAGE.dialysis
    if (confirmAsked && !d.outOfRangeConfirmed) errors.outOfRangeConfirmed = MESSAGE.outOfRangeConfirmed
  }
  return {
    unitOptions,
    lowConfidence: v.flags.includes('lowConfidence'),
    scoreInput: v.flags.includes('scoreInput'),
    approvable,
    canApprove: approvable && unitOk,
    dialysisAsked: asked,
    confirmAsked,
    preview: n?.ok ? { value: n.value, unit: n.unit } : undefined,
    errors,
  }
}

export function checkAiReview(
  x: Pick<DocumentExtraction, 'values' | 'version' | 'identityCheck'>,
  d: AiReviewDraft,
  dob: string,
  opts: {
    now?: Date
    ranges?: Readonly<Partial<Record<LabKey, LabPlausibleRange>>>
    /** Value ids the server answered 400 outOfRange for (its table may be newer). */
    serverAskedConfirm?: ReadonlySet<string>
  } = {},
): AiReviewCheck {
  const today = vnDay(opts.now ?? new Date())
  const sampledAt = parseSampledAt(d.sampledAt, today)
  const identity = identityBanner(x.identityCheck)
  const pending = x.values.filter((v) => v.decision === 'pending' && d.rows[v.id])
  const rows: Record<string, AiReviewRowCheck> = {}
  for (const v of pending)
    rows[v.id] = checkAiReviewRow(v, d.rows[v.id], dob, sampledAt, {
      ranges: opts.ranges ?? LAB_PLAUSIBLE_RANGES,
      serverAskedConfirm: opts.serverAskedConfirm?.has(v.id),
    })
  const approve = pending.filter((v) => d.rows[v.id].decision === 'approve')
  const reject = pending.filter((v) => d.rows[v.id].decision === 'reject')
  const errors: AiReviewCheck['errors'] = {}
  if (!approve.length && !reject.length) errors.decisions = MESSAGE.decisions
  if (approve.length) {
    if (!sampledAt) errors.sampledAt = MESSAGE.sampledAt
    else if (!d.sampledAtConfirmed) errors.sampledAtConfirmed = MESSAGE.sampledAtConfirmed
    if (identity.tone === 'blocked') errors.decisions = MESSAGE.identityBlocked
    if (identity.tone === 'tick' && !d.identityConfirmed) errors.identityConfirmed = MESSAGE.identityConfirmed
  }
  const rowsOk = approve.every((v) => Object.keys(rows[v.id].errors).length === 0)
  const check: AiReviewCheck = {
    rows,
    identity,
    sampledAt,
    errors,
    approving: approve.length,
    rejecting: reject.length,
  }
  if (Object.keys(errors).length || !rowsOk) return check
  return {
    ...check,
    body: {
      version: x.version,
      // The schema wants a date even when nothing is approved; a rejection stores no value, so today stands in.
      sampledAt: sampledAt ?? today,
      ...(approve.length && identity.tone === 'tick' ? { identityConfirmed: true } : {}),
      decisions: [...approve, ...reject].map((v) => {
        const r = d.rows[v.id]
        const c = rows[v.id]
        if (r.decision === 'reject') return { valueId: v.id, action: 'reject' as const }
        return {
          valueId: v.id,
          action: 'approve' as const,
          unit: r.unit,
          ...(c.dialysisAsked ? { dialysis: r.dialysis } : {}),
          ...(c.confirmAsked ? { outOfRangeConfirmed: true } : {}),
        }
      }),
    },
  }
}

export type AiReviewFailure =
  | { kind: 'validation'; rows: Record<string, AiReviewRowField[]>; confirm: string[]; other: boolean }
  | { kind: 'conflict' | 'identity' | 'consent' | 'denied' | 'unavailable' | 'error' }

/** What a refused `POST /decisions` means for the screen; `decisions.i.*` details point back at the body's value ids. */
export function aiReviewFailure(
  e: { status: number; code?: string; details?: readonly string[] },
  body: ReviewDecisionBody,
): AiReviewFailure {
  if (e.status === 503) return { kind: 'unavailable' }
  if (e.status === 403) return { kind: e.code === 'CONSENT_REQUIRED' ? 'consent' : 'denied' }
  if (e.status === 409) return { kind: e.code === 'IDENTITY_MISMATCH' ? 'identity' : 'conflict' }
  if (e.status !== 400) return { kind: 'error' }
  const rows: Record<string, AiReviewRowField[]> = {}
  const confirm: string[] = []
  let other = !e.details?.length
  for (const d of e.details ?? []) {
    const [path, code] = d.split(':')
    const m = /^decisions\.(\d+)\.(\w+)/.exec(path)
    const id = m ? body.decisions[Number(m[1])]?.valueId : undefined
    const field = m?.[2] === 'action' ? 'decision' : m?.[2]
    if (!id || !field || !['decision', 'unit', 'dialysis', 'outOfRangeConfirmed'].includes(field)) {
      other = true
      continue
    }
    rows[id] = [...(rows[id] ?? []), field as AiReviewRowField]
    if (field === 'outOfRangeConfirmed' && code === 'outOfRange') confirm.push(id)
  }
  return { kind: 'validation', rows, confirm, other }
}
