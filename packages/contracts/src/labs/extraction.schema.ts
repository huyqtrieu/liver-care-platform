import { z } from 'zod'
import { isoDateSchema } from '../common/datetime'

/** Document kinds — matches DocKind in packages/core/src/types.ts. */
export const docKindSchema = z.enum(['xetNghiem', 'sieuAm', 'noiSoi', 'ctMri', 'toaThuoc', 'giayRaVien', 'khac'])
export type DocKind = z.infer<typeof docKindSchema>

/** A LabKey of packages/core labs.ts; contracts cannot import core, so the api checks membership. */
export const labKeySchema = z.string().regex(/^[a-z][a-zA-Z0-9]*$/)

/** Flag as printed on the sheet — matches LabFlag in packages/core/src/labs.ts. */
export const labFlagSchema = z.enum(['high', 'low', 'pos'])
export type LabFlag = z.infer<typeof labFlagSchema>

/** Image quality of the sheet — matches PageQuality in packages/core/src/types.ts. */
export const pageQualitySchema = z.enum(['ok', 'blurry', 'glare', 'cut'])
export type PageQuality = z.infer<typeof pageQualitySchema>

// M3 fields default to null so M1 adapter output still parses (additive); missing is always null, never guessed.
const printed = z.string().min(1).nullable().default(null)

/**
 * One lab row read from a sheet by ai-extractor (ADR-015, FR-403): exactly what is printed, never inferred.
 * `unit` is the unit as printed: unit conversion and plausibility checks happen in the api (FR-409), confidence
 * thresholds in the review UI (FR-405) — none here. Strict: no diagnosis or any other extra field passes.
 */
export const extractedLabSchema = z.strictObject({
  key: labKeySchema,
  /** Numeric result as printed; null when the row is there but the number is unreadable or absent. */
  value: z.number().finite().nullable(),
  /** Qualitative result as printed (e.g. "Âm tính"); null for purely numeric rows. */
  text: z.string().min(1).nullable(),
  unit: z.string().min(1).nullable(),
  /** The printed row, verbatim (FR-403). */
  sourceText: z.string().min(1),
  confidence: z.number().min(0).max(1),
  /** Reference range as printed, e.g. "(3.4 - 20.5)" (FR-402). */
  ref: printed,
  flag: labFlagSchema.nullable().default(null),
  /** 0-based page index of the document. */
  page: z.number().int().min(0).nullable().default(null),
})
export type ExtractedLab = z.infer<typeof extractedLabSchema>
/** What an adapter may emit: M3 fields optional (they default to null). */
export type ExtractedLabInput = z.input<typeof extractedLabSchema>

/** Who the sheet says it belongs to, as read — checked against the record by identityCheck() (HZ-18). */
export const readIdentitySchema = z.strictObject({
  name: printed,
  /** Date of birth printed on the sheet, written as YYYY-MM-DD. */
  dob: isoDateSchema.nullable().default(null),
  birthYear: z.number().int().min(1900).max(2100).nullable().default(null),
  code: printed,
  sourceText: printed,
})
export type ReadIdentity = z.infer<typeof readIdentitySchema>

/**
 * ai-extractor output (FR-402): labs plus findings, identity, sheetDate, quality and the adapter version (NFR-071).
 * Read only — no diagnosis field exists (FR-403). Server-internal: not part of the public OpenAPI document.
 */
export const extractionResultSchema = z.strictObject({
  labs: z.array(extractedLabSchema),
  /** Free text printed as the result/conclusion of non-lab sheets, verbatim. */
  findings: printed,
  identity: readIdentitySchema.nullable().default(null),
  /** Date printed on the sheet (collection, else report); the reviewer confirms it as `sampledAt`. */
  sheetDate: isoDateSchema.nullable().default(null),
  quality: pageQualitySchema.nullable().default(null),
  /** Adapter + OCR server version used for this read (NFR-071). M3.6 makes the adapters emit it. */
  adapterVersion: printed,
})
export type ExtractionResult = z.infer<typeof extractionResultSchema>
export type ExtractionResultInput = z.input<typeof extractionResultSchema>
