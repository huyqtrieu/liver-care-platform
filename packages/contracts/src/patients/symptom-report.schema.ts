import { z } from 'zod'
import { isoDateSchema, isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { paginatedSchema } from '../common/pagination'
import { caregiverSchema } from './patient.schema'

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
  /** Device time; null when the device sent none, so nobody takes the server's time for the family's (D-07). */
  at: isoDateTimeSchema.nullable(),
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
  /** Somebody took the danger alert: they know of it, no more than that (it may be a slip). */
  acknowledgedAt: isoDateTimeSchema.nullable(),
  /** Staff wrote down what they did and closed it. Only this may read "khoa đã xử lý" (M5 L10b). */
  handledAt: isoDateTimeSchema.nullable(),
  /** How the sender is related to the patient, for staff; null for families and when unknown. */
  reportedBy: z.string().min(1).nullable(),
})
export type SymptomReport = z.infer<typeof symptomReportSchema>

/** `GET /patients/{id}/symptoms` (FR-204): every report of one record, `noSymptoms` included, newest first. */
export const symptomReportListSchema = paginatedSchema(symptomReportSchema)
export type SymptomReportList = z.infer<typeof symptomReportListSchema>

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

/* ---------------- Review queue (FR-205) ---------------- */

export const symptomQueueItemSchema = symptomReportSchema.extend({
  patient: z.object({ id: patientIdSchema, code: z.string().min(1), displayName: z.string().min(1) }),
  /** The danger alert of this report; `null` for every other severity. */
  alertId: idSchema.nullable(),
  /** Last thing staff did about it, such as a call nobody answered, so the next person knows (HZ-68). */
  lastReview: symptomReviewSchema.nullable(),
})
export type SymptomQueueItem = z.infer<typeof symptomQueueItemSchema>
export const symptomQueueSchema = paginatedSchema(symptomQueueItemSchema)
export type SymptomQueue = z.infer<typeof symptomQueueSchema>

/** `POST /symptom-reports/{id}/review`: `outcome` is required when the report has a danger alert or was never classified. */
export const symptomReviewBodySchema = z.strictObject({ outcome: reviewOutcomeSchema.optional() })
export type SymptomReviewBody = z.input<typeof symptomReviewBodySchema>

/** `GET /symptom-reports/{id}` (D-17): everything staff need to act on a report, whatever its severity. */
export const symptomReportDetailSchema = z.object({
  patient: z.object({
    id: patientIdSchema,
    code: z.string().min(1),
    fullName: z.string().min(1),
    dateOfBirth: isoDateSchema,
  }),
  report: symptomReportSchema,
  /** Its danger alert: still open means somebody has to take it before the report can be closed (D-04). */
  alertId: idSchema.nullable(),
  /** Other unhandled reports of the same patient, danger first, at most 20; `otherReportsTotal` counts them all. */
  otherReports: z.array(symptomReportSchema),
  otherReportsTotal: z.number().int().min(0),
  /** Who sent the report. `stillLinked: false` = this person lost access to the record since: check before talking. */
  reporter: z
    .object({
      name: z.string().min(1),
      relation: z.string().min(1).nullable(),
      phone: z.string().min(1).nullable(),
      stillLinked: z.boolean(),
    })
    .nullable(),
  emergencyContact: caregiverSchema.nullable(),
  /** A number is stored but cannot be read: not the same as "no number" (HZ-56). */
  contactsUnreadable: z.boolean(),
  /** "BS phụ trách", display only; null when nobody or no longer active. */
  doctorName: z.string().min(1).nullable(),
  /** What staff did about the report so far, oldest first. */
  reviews: z.array(symptomReviewSchema),
})
export type SymptomReportDetail = z.infer<typeof symptomReportDetailSchema>
