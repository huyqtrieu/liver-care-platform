import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema } from '../common/ids'
import { cursorPageSchema, cursorQuerySchema } from '../common/pagination'

/** SRS 4 `AuditEvent.category` (8 values, CHECK constraint in apps/api). */
export const auditCategorySchema = z.enum(['auth', 'view', 'edit', 'document', 'export', 'admin', 'alert', 'access'])
export type AuditCategory = z.infer<typeof auditCategorySchema>
export const auditOutcomeSchema = z.enum(['ok', 'denied'])

/**
 * `GET /audit-events` (M2-L12, FR-904): newest first. `category` takes one value or a comma list ("auth,access").
 */
export const auditEventListQuerySchema = cursorQuerySchema
  .extend({
    category: z
      .string()
      .max(200)
      .transform((s) => s.split(',').filter(Boolean))
      .pipe(z.array(auditCategorySchema).min(1))
      .optional(),
    outcome: auditOutcomeSchema.optional(),
    since: isoDateTimeSchema.optional(),
  })
  .strict()
export type AuditEventListQuery = z.input<typeof auditEventListQuerySchema>

/**
 * One audit row as head/admin read it. Only field names and counts from `detail` (NFR-012); the free-text `reason`,
 * `device` and `correlationId` are never returned (FR-904 — clinical text could hide in a reason).
 */
export const auditEventSchema = z.object({
  id: idSchema,
  at: isoDateTimeSchema,
  actor: z.object({
    kind: z.enum(['staff', 'patientUser', 'system']),
    id: idSchema.nullable(),
    name: z.string().nullable(),
    role: z.string().nullable(),
  }),
  category: auditCategorySchema,
  action: z.string().min(1),
  outcome: auditOutcomeSchema,
  patientId: idSchema.nullable(),
  /** Hospital record code of `patientId`, for people who do not read UUIDs. */
  patientCode: z.string().nullable(),
  targetId: z.string().nullable(),
  detail: z.object({ fields: z.array(z.string()).optional(), count: z.number().int().optional() }).nullable(),
})
export type AuditEventRow = z.infer<typeof auditEventSchema>

export const auditEventListSchema = cursorPageSchema(auditEventSchema)
export type AuditEventList = z.infer<typeof auditEventListSchema>
