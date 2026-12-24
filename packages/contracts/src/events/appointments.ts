import { z } from 'zod'
import { appointmentStatusSchema } from '../appointments/appointment.schema'
import { idSchema } from '../common/ids'
import { defineEvent } from './envelope'

/**
 * FR-601 (M4-L1, D-10): an appointment was created (`from: null`) or changed status. Ids and states only: no reason, no
 * clinical data. M4 adds no consumer.
 */
export const appointmentStatusChangedEvent = defineEvent(
  'appointment.statusChanged',
  1,
  z.strictObject({
    appointmentId: idSchema,
    from: appointmentStatusSchema.nullable(),
    to: appointmentStatusSchema,
  }),
)
