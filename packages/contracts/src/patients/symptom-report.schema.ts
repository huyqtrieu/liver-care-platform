import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { paginatedSchema } from '../common/pagination'

/** The 17 tracked symptoms — matches SymptomKey in packages/core/src/types.ts. */
export const symptomKeySchema = z.enum([
  'sot',
  'vangDa',
  'ngua',
  'nonOi',
  'dauBung',
  'chuongBung',
  'phu',
  'xuatHuyet',
  'nuocTieuIt',
  'lomo',
  'luLan',
  'khoTho',
  'chuongBungCang',
  'phanBac',
  'tieuChay',
  'vetMo',
  'quenThuoc',
])
export type SymptomKey = z.infer<typeof symptomKeySchema>

/** Infant stool colour card: 1–3 pale (abnormal), 4–7 pigmented (normal). */
// zod 4 dropped numeric-array z.enum([...]) — a union of literals keeps the same wire type (1|…|7).
export const stoolColorSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
])
export type StoolColor = z.infer<typeof stoolColorSchema>

export const urineAmountSchema = z.enum(['binhThuong', 'it', 'ratIt'])
export const appetiteSchema = z.enum(['tot', 'giam', 'kem'])
/** Matches Severity in packages/core/src/types.ts. */
export const severitySchema = z.enum(['danger', 'caution', 'stable'])

/* ---------------- Request: params / query / body ---------------- */

export const symptomReportParamsSchema = z.object({ id: patientIdSchema }).strict()
export type SymptomReportParams = z.infer<typeof symptomReportParamsSchema>

/** Query currently only has `source` (telemetry); extend additively. */
export const symptomReportQuerySchema = z.object({ source: z.enum(['app', 'web', 'staff']).default('app') }).strict()
export type SymptomReportQuery = z.input<typeof symptomReportQuerySchema>

export const createSymptomReportBodySchema = z
  .object({
    /** Device time of the first tap on send (D-07); absent = the server uses `receivedAt` (SRS 5.2 payloads omit it). */
    at: isoDateTimeSchema.optional(),
    // No .min(1) here: the mobile app legitimately sends symptoms: [] when
    // noSymptoms=true. The superRefine below owns the exclusivity rule
    // (noSymptoms ⟺ no symptoms/stool/urine/temperature), so an empty array must reach it.
    symptoms: z.array(symptomKeySchema),
    /** "No symptoms today" check-in: still stored, but stays out of the review queue. */
    noSymptoms: z.boolean().optional(),
    temperature: z.number().min(30).max(45).optional(),
    stoolColor: stoolColorSchema.optional(),
    urine: urineAmountSchema.optional(),
    appetite: appetiteSchema.optional(),
    note: z.string().trim().max(1000).optional(),
    photoCount: z.number().int().min(0).max(10),
  })
  .strict() // unknown key → 400: field typos are never silently dropped
  .superRefine((v, ctx) => {
    // A stool card or urine answer alone is a valid report (infants often have only the stool card).
    const hasSigns =
      v.symptoms.length > 0 || v.stoolColor !== undefined || v.urine !== undefined || v.temperature !== undefined
    if (v.noSymptoms && hasSigns) {
      ctx.addIssue({
        code: 'custom',
        path: ['noSymptoms'],
        message: 'Khi noSymptoms=true, không được gửi kèm triệu chứng, nhiệt độ, màu phân hoặc nước tiểu.',
      })
    }
    if (!v.noSymptoms && !hasSigns) {
      ctx.addIssue({
        code: 'custom',
        path: ['noSymptoms'],
        message: 'Chọn ít nhất một triệu chứng, màu phân, nước tiểu hoặc đánh dấu "không có triệu chứng".',
      })
    }
  })
export type CreateSymptomReportBody = z.input<typeof createSymptomReportBodySchema>

/* ---------------- Response ---------------- */

/**
 * Response DTO. Deliberately NOT .strict(): responses strip extra fields
 * (BE adds fields additively without breaking older clients).
 */
export const symptomReportSchema = z.object({
  id: idSchema,
  patientId: patientIdSchema,
  at: isoDateTimeSchema,
  symptoms: z.array(symptomKeySchema),
  noSymptoms: z.boolean().optional(),
  temperature: z.number().min(30).max(45).optional(),
  stoolColor: stoolColorSchema.optional(),
  urine: urineAmountSchema.optional(),
  appetite: appetiteSchema.optional(),
  note: z.string().max(1000).optional(),
  photoCount: z.number().int().min(0),
  status: z.enum(['new', 'reviewed']),
  /** DB time the server stored it; waiting time and escalation count from here (D-07). */
  receivedAt: isoDateTimeSchema,
  /** Server triage at submit, never recomputed (FR-209). `null` = no ruleset in force, so not classified (D-19, HZ-70). */
  severity: severitySchema.nullable(),
  reasons: z.array(z.string()),
  /** Danger without a 115 sign: call the department now (FR-203). */
  callNow: z.boolean(),
  rulesetVersion: z.string().min(1).nullable(),
  /** When staff first acknowledged or handled it; the app may say "khoa đã xem" only when this is set (M5 L10b). */
  seenAt: isoDateTimeSchema.nullable(),
})
export type SymptomReport = z.infer<typeof symptomReportSchema>

/** `GET /patients/{id}/symptoms` (FR-204): every report of one record, `noSymptoms` included, newest first. */
export const symptomReportListSchema = paginatedSchema(symptomReportSchema)
export type SymptomReportList = z.infer<typeof symptomReportListSchema>

/* ---------------- Review queue (FR-205) ---------------- */

export const symptomQueueItemSchema = symptomReportSchema.extend({
  patient: z.object({ id: patientIdSchema, code: z.string().min(1), displayName: z.string().min(1) }),
  /** The danger alert of this report; `null` for every other severity. */
  alertId: idSchema.nullable(),
})
export type SymptomQueueItem = z.infer<typeof symptomQueueItemSchema>
export const symptomQueueSchema = paginatedSchema(symptomQueueItemSchema)
export type SymptomQueue = z.infer<typeof symptomQueueSchema>

/** What staff did (D-14, proposal waiting khoa — OQ-098). `khongLienLacDuoc` is recorded but closes nothing. */
export const reviewOutcomeSchema = z.enum(['daGoiGiaDinh', 'huongDanDenVien', 'khongLienLacDuoc'])
export type ReviewOutcome = z.infer<typeof reviewOutcomeSchema>

/** One attempt to deal with a report; a call nobody answered is one too. */
export const symptomReviewSchema = z.object({
  by: z.string().min(1),
  at: isoDateTimeSchema,
  outcome: reviewOutcomeSchema.nullable(),
})
export type SymptomReview = z.infer<typeof symptomReviewSchema>

/** `POST /symptom-reports/{id}/review`: `outcome` is required when the report has a danger alert (the API checks). */
export const symptomReviewBodySchema = z.strictObject({ outcome: reviewOutcomeSchema.optional() })
export type SymptomReviewBody = z.input<typeof symptomReviewBodySchema>
