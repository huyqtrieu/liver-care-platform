import { z } from 'zod'
import { idSchema } from '../common/ids'
import { defineEvent } from './envelope'

const level = z.number().int().min(1)

/**
 * FR-1207 (M5-L1, D-24): notifications only. The alert already exists when these are written; no consumer creates,
 * acknowledges or resolves one (HZ-01, ADR-017 §5). Ids and the level: no severity reasons, no patient name.
 */
export const alertRaisedEvent = defineEvent('alert.raised', 1, z.strictObject({ alertId: idSchema, level }))
export const alertEscalatedEvent = defineEvent(
  'alert.escalated',
  1,
  z.strictObject({ alertId: idSchema, level, escalationId: idSchema }),
)
