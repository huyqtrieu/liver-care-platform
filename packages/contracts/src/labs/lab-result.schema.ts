import { z } from 'zod'
import { isoDateSchema, isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'
import { pageQuerySchema, paginatedSchema } from '../common/pagination'
import { labKeySchema } from './extraction.schema'

/**
 * Units a person may pick for a lab value (FR-408, FR-409): the catalogue units of packages/core labs.ts plus the
 * printed alternatives FR-409 converts (bilirubin/creatinine mg/dL, albumin g/dL). `none` = dimensionless (INR,
 * tỷ trọng), chosen on purpose so a missing unit is never read as "no unit". Which unit fits which LabKey is M3.1.
 */
export const labUnitSchema = z.enum([
  'µmol/L',
  'mg/dL',
  'g/L',
  'g/dL',
  'U/L',
  'mmol/L',
  'mg/L',
  'ng/mL',
  'mIU/L',
  'pmol/L',
  'G/L',
  'T/L',
  'fL',
  'pg',
  '%',
  'giây',
  'none',
])
export type LabUnit = z.infer<typeof labUnitSchema>

/** FR-408 / D23: manual entries wait for a second person while dual control is on; never a score or chart input. */
export const labResultStatusSchema = z.enum(['pending', 'approved'])
export type LabResultStatus = z.infer<typeof labResultStatusSchema>

/** Lab value as stored (ADR-014 + `dialysis`, `status` — M3-BRD §9 deviation): unit is the canonical one after FR-409. */
export const labResultSchema = z.object({
  id: idSchema,
  patientId: patientIdSchema,
  code: labKeySchema,
  value: z.number().finite(),
  unit: labUnitSchema,
  sampledAt: isoDateSchema,
  source: z.enum(['ocr', 'manual']),
  /** Set for `ocr`; the optional reference sheet for `manual`. */
  documentId: idSchema.nullable(),
  /** MELD group only (FR-302); null when not asked. */
  dialysis: z.boolean().nullable(),
  status: labResultStatusSchema,
  enteredBy: idSchema.nullable(),
  approvedBy: idSchema.nullable(),
  approvedAt: isoDateTimeSchema.nullable(),
  version: z.number().int().min(1),
})
export type LabResult = z.infer<typeof labResultSchema>

/* ---------------- AI review decision (FR-404, FR-409, HZ-04/05/18/20/37) ---------------- */

export const valueDecisionSchema = z
  .object({
    valueId: idSchema,
    action: z.enum(['approve', 'reject']),
    /** Unit as printed, picked by the reviewer — never prefilled from the catalogue. Required to approve. */
    unit: labUnitSchema.optional(),
    /** Required by the api for the MELD group (HZ-20). */
    dialysis: z.boolean().optional(),
    /** The reviewer re-confirmed a value outside the plausible range (FR-409). */
    outOfRangeConfirmed: z.boolean().optional(),
  })
  .strict()
  .refine((d) => d.action === 'reject' || d.unit !== undefined, { path: ['unit'], message: 'Chọn đơn vị trên phiếu' })
export type ValueDecision = z.infer<typeof valueDecisionSchema>

export const reviewDecisionBodySchema = z
  .object({
    /** Document version read by the reviewer; stale → 409 VERSION_CONFLICT. */
    version: z.number().int().min(1),
    /** Collection date confirmed by the reviewer from `sheetDate`; never defaulted to the upload date (HZ-04). */
    sampledAt: isoDateSchema,
    /** Reviewer ticked the identity check when the server says `needsTick` (HZ-18). */
    identityConfirmed: z.boolean().optional(),
    decisions: z.array(valueDecisionSchema).min(1).max(200),
  })
  .strict()
export type ReviewDecisionBody = z.infer<typeof reviewDecisionBodySchema>

/* ---------------- Manual entry (FR-408) ---------------- */

export const manualLabEntryBodySchema = z
  .object({
    code: labKeySchema,
    /** FR-409: ≤ 0 and NaN are refused. */
    value: z.number().finite().positive(),
    unit: labUnitSchema,
    sampledAt: isoDateSchema,
    dialysis: z.boolean().optional(),
    /** Optional reference sheet. */
    documentId: idSchema.optional(),
    outOfRangeConfirmed: z.boolean().optional(),
  })
  .strict()
export type ManualLabEntryBody = z.infer<typeof manualLabEntryBodySchema>

export const labResultParamsSchema = z.object({ id: idSchema }).strict()
export const approveLabResultBodySchema = z.object({ version: z.number().int().min(1) }).strict()
export type ApproveLabResultBody = z.infer<typeof approveLabResultBodySchema>

/** Default `approved`: pending values only appear when asked for, with their status (M3.10a). */
export const labResultListQuerySchema = pageQuerySchema.extend({
  code: labKeySchema.optional(),
  status: labResultStatusSchema.default('approved'),
})
export type LabResultListQuery = z.input<typeof labResultListQuerySchema>
export const labResultListSchema = paginatedSchema(labResultSchema)
export type LabResultList = z.infer<typeof labResultListSchema>

export const pendingLabResultQuerySchema = pageQuerySchema
export type PendingLabResultQuery = z.input<typeof pendingLabResultQuerySchema>
/** Each row says whose value it is, so the approver never approves an unnamed record (HZ-07). */
export const pendingLabResultSchema = labResultSchema.extend({
  patient: z.object({ code: z.string(), name: z.string(), dob: isoDateSchema }),
})
export type PendingLabResult = z.infer<typeof pendingLabResultSchema>
export const pendingLabResultListSchema = paginatedSchema(pendingLabResultSchema)
export type PendingLabResultList = z.infer<typeof pendingLabResultListSchema>
