import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema } from '../common/ids'
import { cursorPageSchema, cursorQuerySchema } from '../common/pagination'

/** `POST /access-grants` (M2-L13, FR-1007): break-glass on one patient outside the caller's teams. */
export const breakGlassBodySchema = z.strictObject({
  patientId: idSchema,
  /** At least 15 characters after trimming (FR-1007). No clinical details: the reason is kept for review. */
  reason: z.string().trim().min(15).max(500),
})
export type BreakGlassBody = z.input<typeof breakGlassBodySchema>

export const accessGrantParamsSchema = z.object({ id: idSchema })

/** The grant as its creator sees it after creating or ending it. */
export const accessGrantSchema = z.object({
  id: idSchema,
  patientId: idSchema,
  grantedAt: isoDateTimeSchema,
  expiresAt: isoDateTimeSchema,
  revokedAt: isoDateTimeSchema.nullable(),
})
export type AccessGrantResult = z.infer<typeof accessGrantSchema>

/** `GET /access-grants` (M2-L13): head and admin (`audit:read`); `pending=true` = not reviewed yet. */
export const grantReviewListQuerySchema = cursorQuerySchema.extend({ pending: z.stringbool().optional() }).strict()
export type GrantReviewListQuery = z.input<typeof grantReviewListQuerySchema>

/**
 * One grant for review: reason, times, who made it, who reviewed it, and the record code. No record data (M2-BRD L13).
 * `overdue` = not reviewed within BREAK_GLASS_REVIEW_HOURS of `grantedAt` (72 h — proposal, OQ-045).
 */
export const grantReviewSchema = z.object({
  id: idSchema,
  patientCode: z.string().nullable(),
  staff: z.object({ id: idSchema, name: z.string().nullable() }),
  reason: z.string(),
  grantedAt: isoDateTimeSchema,
  expiresAt: isoDateTimeSchema,
  revokedAt: isoDateTimeSchema.nullable(),
  reviewedAt: isoDateTimeSchema.nullable(),
  reviewer: z.object({ id: idSchema, name: z.string().nullable() }).nullable(),
  reviewNote: z.string().nullable(),
  overdue: z.boolean(),
})
export type GrantReview = z.infer<typeof grantReviewSchema>
export const grantReviewListSchema = cursorPageSchema(grantReviewSchema)
export type GrantReviewList = z.infer<typeof grantReviewListSchema>

/** `POST /access-grants/:id/review` (head, `access:review`): once per grant. */
export const grantReviewBodySchema = z.strictObject({ note: z.string().trim().max(500).optional() })
export type GrantReviewBody = z.input<typeof grantReviewBodySchema>
