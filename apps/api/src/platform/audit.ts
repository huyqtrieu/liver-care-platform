import { and, count, eq, gt, min } from 'drizzle-orm'
import { z } from 'zod'
import { AUDIT_ACTOR_KINDS, AUDIT_CATEGORIES, AUDIT_OUTCOMES, auditEvents } from '../modules/audit/schema'
import type { Db } from './db'

// Identifier-like names only, so a phone number, a lab value or a sentence cannot pass as a "field" (NFR-012).
const fieldName = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.]{0,63}$/)

const auditEntrySchema = z.object({
  actor: z.object({
    kind: z.enum(AUDIT_ACTOR_KINDS),
    id: z.uuid().optional(),
    name: z.string().min(1).max(200).optional(),
    role: z.string().min(1).max(32).optional(),
  }),
  category: z.enum(AUDIT_CATEGORIES),
  // `<area>.<verb>`, e.g. auth.login, access.denied (FR-1008).
  action: z.string().regex(/^[a-z][a-zA-Z]*(\.[a-z][a-zA-Z]*)+$/),
  outcome: z.enum(AUDIT_OUTCOMES),
  patientId: z.uuid().optional(),
  targetId: z.string().min(1).max(128).optional(),
  reason: z.string().min(1).max(500).optional(),
  detail: z
    .strictObject({ fields: z.array(fieldName).max(100).optional(), count: z.number().int().min(0).optional() })
    .optional(),
  device: z.string().min(1).max(200).optional(),
  correlationId: z.string().min(1).max(128).optional(),
})
export type AuditEntry = z.input<typeof auditEntrySchema>

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export type Audit = {
  /** `ok` joins the caller's transaction and rolls back with it; `denied` commits on its own so a rollback keeps it. */
  record(tx: Db | Tx, entry: AuditEntry): Promise<void>
}

/** Shared audit writer (ADR-017 G2, ARCHITECTURE 7.5); the `audit` module owns the table. */
export function createAudit(db: Db): Audit {
  return {
    async record(tx, entry) {
      const { actor, ...rest } = auditEntrySchema.parse(entry)
      await (rest.outcome === 'denied' ? db : tx).insert(auditEvents).values({
        ...rest,
        actorKind: actor.kind,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
      })
    },
  }
}

/** Audit actor of a signed-in principal: caregiver accounts are `patientUser`, everyone else `staff` (M2-L8a). */
export const actorOf = (me: { id: string; kind: 'staff' | 'patient'; name: string; role: string }) => ({
  kind: me.kind === 'patient' ? ('patientUser' as const) : ('staff' as const),
  id: me.id,
  name: me.name,
  role: me.role,
})

export const AUDIT = Symbol('AUDIT')

/** A staff member's successful `action` rows after `since`: count and oldest time, for DB-side rate limits (D14). */
export async function recentStaffActions(
  db: Db,
  staffId: string,
  action: string,
  since: Date,
): Promise<{ n: number; oldest: Date | null }> {
  const [row] = await db
    .select({ n: count(), oldest: min(auditEvents.at) })
    .from(auditEvents)
    .where(
      and(
        eq(auditEvents.actorKind, 'staff'),
        eq(auditEvents.actorId, staffId),
        eq(auditEvents.action, action),
        eq(auditEvents.outcome, 'ok'),
        gt(auditEvents.at, since),
      ),
    )
  return row
}
