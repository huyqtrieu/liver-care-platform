import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'

/** FR-1001 step 1: password. Wrong / unknown / locked all return the same 401 (no account enumeration). */
export const staffLoginBodySchema = z
  .object({ username: z.string().min(1).max(64), password: z.string().min(1).max(256) })
  .strict()
export type StaffLoginBody = z.infer<typeof staffLoginBodySchema>

/** Short-lived MFA challenge (TTL: SRS 6.8). No JWT before step 2. */
export const mfaChallengeSchema = z.object({ challengeToken: z.string().min(1), expiresAt: isoDateTimeSchema })
export type MfaChallenge = z.infer<typeof mfaChallengeSchema>

/** FR-1001 step 2: TOTP. Attempts per challenge are capped (OQ-077); over the cap the challenge is void → 429. */
export const staffMfaBodySchema = z
  .object({ challengeToken: z.string().min(1), code: z.string().regex(/^\d{6}$/) })
  .strict()
export type StaffMfaBody = z.infer<typeof staffMfaBodySchema>

/**
 * Access JWT + rotating refresh token (FR-1002; TTLs: SRS 6.8). Refresh = opaque random string, server stores only its hash.
 * `idleExpiresAt` lets clients warn before the idle lock (FR-1009); `sessionExpiresAt` = hard staff session cap.
 * Web BFF keeps tokens in httpOnly cookies (ADR-011).
 */
export const authTokensSchema = z.object({
  accessToken: z.string().min(1),
  accessExpiresAt: isoDateTimeSchema,
  refreshToken: z.string().min(1),
  idleExpiresAt: isoDateTimeSchema,
  sessionExpiresAt: isoDateTimeSchema,
})
export type AuthTokens = z.infer<typeof authTokensSchema>

/** Reusing a rotated refresh token revokes the whole family → 401. */
export const refreshBodySchema = z.object({ refreshToken: z.string().min(1) }).strict()
export type RefreshBody = z.infer<typeof refreshBodySchema>

/**
 * Why a 401 AUTH_REQUIRED happened, for clients that must react differently (FR-1002, FR-1009). Sent inside the
 * standard envelope (ADR-010) as `details: [{ path: 'reason', code: <reason>, message }]`.
 */
export const authFailureReasonSchema = z.enum(['accessExpired', 'idle', 'sessionMax', 'refreshReused'])
export type AuthFailureReason = z.infer<typeof authFailureReasonSchema>
