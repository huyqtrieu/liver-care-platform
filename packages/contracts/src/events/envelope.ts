import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema, patientIdSchema } from '../common/ids'

/** Who caused the event. `system` = scheduler/worker (no user). */
export const eventActorSchema = z.object({
  kind: z.enum(['staff', 'patientUser', 'system']),
  id: idSchema.optional(),
})

/**
 * Domain event envelope (ADR-017). Payload stays minimal — ids and states, no clinical values (ARC-05);
 * consumers read details through the owning module's facade.
 */
const EVENT_TYPE = /^[a-z][a-zA-Z]*(\.[a-z][a-zA-Z]*)+\.v[1-9]\d*$/

export const eventEnvelopeSchema = z.object({
  id: z.uuid(),
  type: z.string().regex(EVENT_TYPE),
  version: z.number().int().min(1),
  occurredAt: isoDateTimeSchema,
  aggregateId: idSchema,
  /** Increments per aggregate; consumers drop events older than the state they hold (out-of-order delivery). */
  aggregateVersion: z.number().int().min(1),
  patientId: patientIdSchema.optional(),
  actor: eventActorSchema,
  correlationId: z.string().min(1).max(128),
  payload: z.unknown(),
})
export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>

/**
 * defineEvent('alert.raised', 1, payload) → schema whose `type` is exactly 'alert.raised.v1'.
 * Breaking payload change = new version (v2) published alongside v1 until all consumers move.
 */
export const defineEvent = <N extends string, V extends number, P extends z.ZodTypeAny>(
  name: N,
  version: V,
  payload: P,
) => {
  const type = `${name}.v${version}` as `${N}.v${V}`
  if (!EVENT_TYPE.test(type)) throw new Error(`Invalid event type "${type}" — expected <module>.<action>.v<n>`)
  return eventEnvelopeSchema.extend({ type: z.literal(type), version: z.literal(version), payload })
}
