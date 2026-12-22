import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { patientIdSchema } from '../common/ids'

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

/* ---------------- Request: params / query / body ---------------- */

export const symptomReportParamsSchema = z.object({ id: patientIdSchema }).strict()
export type SymptomReportParams = z.infer<typeof symptomReportParamsSchema>

/** Query currently only has `source` (telemetry); extend additively. */
export const symptomReportQuerySchema = z.object({ source: z.enum(['app', 'web', 'staff']).default('app') }).strict()
export type SymptomReportQuery = z.input<typeof symptomReportQuerySchema>

export const createSymptomReportBodySchema = z
  .object({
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
  id: z.string().min(1).max(64),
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
})
export type SymptomReport = z.infer<typeof symptomReportSchema>
