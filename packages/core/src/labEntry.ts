/**
 * FR-408 manual lab entry on the staff web (M3.14; HZ-05, HZ-20, HZ-62): what the form asks, what it would save and
 * who may approve. The api checks the same body again (M3.10a); this only keeps a person from sending a bad one.
 */
import type { LabResult, LabUnit, ManualLabEntryBody } from '@liver-care/contracts'
import { ageMonths, vnDay } from './format.ts'
import { type LabKey, labMeta } from './labs.ts'
import { LAB_PLAUSIBLE_RANGES, type LabPlausibleRange, labUnitOptions, normalizeLabValue } from './labUnits.ts'

export type LabEntryField = 'code' | 'value' | 'unit' | 'sampledAt' | 'dialysis' | 'outOfRangeConfirmed'
export type LabEntryErrors = Partial<Record<LabEntryField, string>>

/** As typed: value and date are raw text; unit and dialysis start unset and are never prefilled (HZ-05, HZ-20). */
export interface LabEntryDraft {
  code?: LabKey
  value: string
  unit?: LabUnit
  /** dd/mm/yyyy as typed; never defaults to today (HZ-04). */
  sampledAt: string
  dialysis?: boolean
  outOfRangeConfirmed: boolean
}

export interface LabEntryCheck {
  errors: LabEntryErrors
  unitOptions: LabUnit[]
  dialysisAsked: boolean
  /** Show the out-of-range confirmation: the range table flags it, or the server did (its table may be newer). */
  confirmAsked: boolean
  /** Value and unit as they will be stored (FR-409), once value and unit are valid. */
  preview?: { value: number; unit: LabUnit }
  /** Set only when there is no error. */
  body?: ManualLabEntryBody
}

const MESSAGE: Record<LabEntryField, string> = {
  code: 'Chọn chỉ số.',
  value: 'Nhập giá trị là số lớn hơn 0.',
  unit: 'Chọn đơn vị in trên phiếu.',
  sampledAt: 'Nhập ngày lấy mẫu dạng ngày/tháng/năm, không sau hôm nay.',
  dialysis: 'Chọn có hay không lọc máu.',
  outOfRangeConfirmed: 'Giá trị ngoài miền hợp lý: xác nhận đã đối chiếu phiếu gốc.',
}

const parseValue = (s: string) => {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() === '' ? Number.NaN : n
}

/** dd/mm/yyyy → YYYY-MM-DD; undefined for a date that does not exist or is after `today` (YYYY-MM-DD). */
export function parseSampledAt(s: string, today: string): string | undefined {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  if (!m) return undefined
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const real = new Date(Date.UTC(y, mo - 1, d))
  if (real.getUTCDate() !== d || real.getUTCMonth() !== mo - 1) return undefined
  const iso = `${m[3]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return iso <= today ? iso : undefined
}

/**
 * HZ-20: dialysis is asked for creatinine when the patient is in the MELD group on the sample date (FR-302): age ≥ 12
 * years, the same split as scoreKind() in api.ts. The api uses this rule too.
 */
export function dialysisAsked(code: string, dob: string, sampledAt: string): boolean {
  return code === 'creatinine' && ageMonths(dob, new Date(sampledAt)) >= 144
}

export function checkLabEntry(
  d: LabEntryDraft,
  dob: string,
  opts: {
    now?: Date
    ranges?: Readonly<Partial<Record<LabKey, LabPlausibleRange>>>
    serverAskedConfirm?: boolean
  } = {},
): LabEntryCheck {
  const errors: LabEntryErrors = {}
  const unitOptions = d.code ? labUnitOptions(d.code) : []
  const value = parseValue(d.value)
  const sampledAt = parseSampledAt(d.sampledAt, vnDay(opts.now ?? new Date()))
  const asked = !!d.code && !!sampledAt && dialysisAsked(d.code, dob, sampledAt)
  if (!d.code) errors.code = MESSAGE.code
  if (!(value > 0) || !Number.isFinite(value)) errors.value = MESSAGE.value
  if (!d.unit || !unitOptions.includes(d.unit)) errors.unit = MESSAGE.unit
  if (!sampledAt) errors.sampledAt = MESSAGE.sampledAt
  if (asked && d.dialysis === undefined) errors.dialysis = MESSAGE.dialysis
  const n = d.code && !errors.value && !errors.unit ? normalizeLabValue(d.code, value, d.unit, opts.ranges) : undefined
  const preview = n?.ok ? { value: n.value, unit: n.unit } : undefined
  const confirmAsked = !!n?.ok && (n.needsConfirmation || !!opts.serverAskedConfirm)
  if (confirmAsked && !d.outOfRangeConfirmed) errors.outOfRangeConfirmed = MESSAGE.outOfRangeConfirmed
  const body =
    Object.keys(errors).length === 0 && d.code && d.unit && sampledAt
      ? {
          code: d.code,
          value,
          unit: d.unit,
          sampledAt,
          ...(asked ? { dialysis: d.dialysis } : {}),
          ...(confirmAsked ? { outOfRangeConfirmed: true } : {}),
        }
      : undefined
  return { errors, unitOptions, dialysisAsked: asked, confirmAsked, preview, body }
}

/** A 400's `path:code` details on the form field they name; `other` when one names no field of the form. */
export function labEntryServerErrors(details: readonly string[]): { errors: LabEntryErrors; other: boolean } {
  const errors: LabEntryErrors = {}
  let other = details.length === 0
  for (const d of details) {
    const path = d.split(':')[0].split('.')[0]
    if (path in MESSAGE) errors[path as LabEntryField] = MESSAGE[path as LabEntryField]
    else other = true
  }
  return { errors, other }
}

/** D23, HZ-07: a pending value is approved by someone other than the person who typed it (the api refuses too). */
export function labApproveState(
  r: Pick<LabResult, 'status' | 'enteredBy'>,
  myId: string | undefined,
): { canApprove: boolean; reason?: string } {
  if (r.status !== 'pending') return { canApprove: false }
  if (!myId) return { canApprove: false }
  if (r.enteredBy === myId) return { canApprove: false, reason: 'Người nhập không tự duyệt' }
  return { canApprove: true }
}

/** Label of a unit choice; `none` is spelled out so "no unit" is a choice, never a blank. */
export const labUnitLabel = (u: LabUnit) => (u === 'none' ? 'Không đơn vị' : u)

/** Catalogue label of a stored code, or the code itself for a key the catalogue no longer has. */
export const labLabel = (code: string) => (code in labMeta ? labMeta[code as LabKey].label : code)
