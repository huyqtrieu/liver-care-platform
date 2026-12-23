import { z } from 'zod'

/** Document kinds — matches DocKind in packages/core/src/types.ts. */
export const docKindSchema = z.enum(['xetNghiem', 'sieuAm', 'noiSoi', 'ctMri', 'toaThuoc', 'giayRaVien', 'khac'])
export type DocKind = z.infer<typeof docKindSchema>

/**
 * One lab row read from a sheet by ai-extractor (ADR-015, FR-403): exactly what is printed, never inferred.
 * `key` is a canonical LabKey (packages/core labs.ts); contracts cannot import core, so the api checks membership.
 * `unit` is the unit as printed: unit conversion and plausibility checks happen in the api (FR-409), confidence
 * thresholds in the review UI (FR-405) — none here. Strict: no diagnosis or any other extra field passes.
 */
export const extractedLabSchema = z.strictObject({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  /** Numeric result as printed; null when the row is there but the number is unreadable or absent. */
  value: z.number().finite().nullable(),
  /** Qualitative result as printed (e.g. "Âm tính"); null for purely numeric rows. */
  text: z.string().min(1).nullable(),
  unit: z.string().min(1).nullable(),
  /** The printed row, verbatim (FR-403). */
  sourceText: z.string().min(1),
  confidence: z.number().min(0).max(1),
})
export type ExtractedLab = z.infer<typeof extractedLabSchema>

/**
 * ai-extractor output. M1 covers labs only; the rest of FR-402 (findings, identity, sheetDate, quality,
 * reference range/flag, page) is proposed for M3. Server-internal: not part of the public OpenAPI document.
 */
export const extractionResultSchema = z.strictObject({ labs: z.array(extractedLabSchema) })
export type ExtractionResult = z.infer<typeof extractionResultSchema>
