import { z } from 'zod'

/**
 * Standard error envelope — matches the default NestJS HttpException shape already used:
 * { statusCode, message, error } plus a required machine-readable `code`.
 * `details` (optional) holds normalized zod issues on 400; NEVER clinical data or internals.
 */
/** Machine-readable reason; clients branch on this, never on `message`. */
export const errorCodeSchema = z.enum([
  'AUTH_REQUIRED',
  'MFA_REQUIRED',
  'SCOPE_DENIED',
  'CONSENT_REQUIRED',
  'RATE_LIMITED',
  'VALIDATION_FAILED',
  'SERVICE_UNAVAILABLE',
  'ACCOUNT_LOCKED',
  'VIDEO_WINDOW_CLOSED',
  'DOCUMENT_NOT_CLEAN',
  'OTP_EXPIRED',
  'LINK_RECONFIRM_REQUIRED',
  'NOT_FOUND',
  'VERSION_CONFLICT',
  'INVALID_TRANSITION',
  /** FR-404 / HZ-18: the identity read off the sheet does not match the record; approval blocked, no override. */
  'IDENTITY_MISMATCH',
  'INTERNAL_ERROR',
  /** Any other 4xx with no specific code (413 body too large, 415 unsupported media type…). */
  'BAD_REQUEST',
])
export type ErrorCode = z.infer<typeof errorCodeSchema>

export const errorEnvelopeSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  message: z.union([z.string(), z.array(z.string())]),
  error: z.string(), // reason phrase: "Bad Request", "Not Found"…
  code: errorCodeSchema,
  details: z.array(z.object({ path: z.string(), code: z.string(), message: z.string() })).optional(),
  retryAfter: z.number().int().optional(), // seconds, on 429
})
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>
