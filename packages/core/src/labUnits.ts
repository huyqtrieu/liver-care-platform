/**
 * FR-409 / HZ-05: normalize a lab value to its stored unit and check plausibility before it is saved or approved.
 * Conversion factors from SRS Phụ lục 6.1–6.2 (bilirubin ÷ 17,1; creatinine ÷ 88,4; albumin ÷ 10), only the
 * conversions FR-409 lists. Unknown or missing unit is refused, never guessed.
 */
import { type LabUnit, labUnitSchema } from '@liver-care/contracts'
import { type LabKey, labMeta } from './labs.ts'

export interface LabPlausibleRange {
  /** Inclusive, in the canonical unit. */
  min?: number
  max?: number
}

/**
 * D5 physiological plausibility per LabKey, canonical unit — đề xuất, chờ khoa (OQ-025). Empty until the department
 * signs values: then only ≤ 0/NaN is blocked. Never the display fallback ranges of labs.ts (HZ-25).
 */
export const LAB_PLAUSIBLE_RANGES: Readonly<Partial<Record<LabKey, LabPlausibleRange>>> = Object.freeze({})

const CONVERSIONS: Partial<Record<LabKey, { from: LabUnit; factor: number }>> = {
  bilirubin: { from: 'mg/dL', factor: 17.1 },
  creatinine: { from: 'mg/dL', factor: 88.4 },
  albumin: { from: 'g/dL', factor: 10 },
}

/** Stored unit: the catalogue unit; an empty catalogue unit means dimensionless (`none`). */
export function canonicalLabUnit(key: LabKey): LabUnit {
  return labUnitSchema.parse(labMeta[key].unit || 'none')
}

/** Units a person may pick for `key` (FR-409): the catalogue unit, then the printed one FR-409 converts. */
export function labUnitOptions(key: LabKey): LabUnit[] {
  const from = CONVERSIONS[key]?.from
  return from ? [canonicalLabUnit(key), from] : [canonicalLabUnit(key)]
}

export type LabNormalizeResult =
  { ok: true; value: number; unit: LabUnit; needsConfirmation: boolean } | { ok: false; reason: 'value' | 'unit' }

export function normalizeLabValue(
  key: LabKey,
  value: number,
  unit: string | undefined,
  ranges: Readonly<Partial<Record<LabKey, LabPlausibleRange>>> = LAB_PLAUSIBLE_RANGES,
): LabNormalizeResult {
  if (!Number.isFinite(value) || value <= 0) return { ok: false, reason: 'value' }
  const canonical = canonicalLabUnit(key)
  const conversion = CONVERSIONS[key]
  let normalized: number
  if (unit === canonical) normalized = value
  else if (conversion && unit === conversion.from) normalized = value * conversion.factor
  else return { ok: false, reason: 'unit' }
  const range = ranges[key]
  const needsConfirmation =
    range !== undefined &&
    ((range.min !== undefined && normalized < range.min) || (range.max !== undefined && normalized > range.max))
  return { ok: true, value: normalized, unit: canonical, needsConfirmation }
}
