import { z } from 'zod'
import { registry } from '../registry'
import { requestIdSchema } from './ids'

/** Bearer access JWT (FR-1002). Public routes set `security: []`. */
registry.registerComponent('securitySchemes', 'bearerAuth', { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
export const bearerAuth = [{ bearerAuth: [] }]

/** FR-1009: background/polling requests send `X-Activity: passive` so they do not extend the idle window. */
export const activityHeaderSchema = z.object({
  'x-activity': z.literal('passive').optional(),
  'x-request-id': requestIdSchema.optional(),
})
