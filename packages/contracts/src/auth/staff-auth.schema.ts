import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema } from '../common/ids'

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

/** FR-1009 reauth after idle (M2-L3): the session's own access token (may be expired) + password + TOTP. */
export const reauthBodySchema = z
  .object({ password: z.string().min(1).max(256), code: z.string().regex(/^\d{6}$/) })
  .strict()
export type ReauthBody = z.infer<typeof reauthBodySchema>

/** Reusing a rotated refresh token revokes the whole family → 401. */
export const refreshBodySchema = z.object({ refreshToken: z.string().min(1) }).strict()
export type RefreshBody = z.infer<typeof refreshBodySchema>

/**
 * Why a 401 AUTH_REQUIRED happened, for clients that must react differently (FR-1002, FR-1009). Sent inside the
 * standard envelope (ADR-010) as `details: [{ path: 'reason', code: <reason>, message }]`. `webhookSignature`: the video
 * webhook's signature is missing or wrong (M4-L7b, SRS deviation FR-1006 — C-20), not a session failure.
 */
export const authFailureReasonSchema = z.enum([
  'accessExpired',
  'idle',
  'sessionMax',
  'refreshReused',
  'webhookSignature',
])
export type AuthFailureReason = z.infer<typeof authFailureReasonSchema>

/** SRS 6.7 roles; same values as `Role` in @liver-care/core (the API checks both ways at type level). */
export const roleSchema = z.enum(['caregiver', 'nurse', 'doctor', 'head', 'admin'])

/** Same values as `AccountStatus` in @liver-care/core. The guard lets only `active` through. */
export const accountStatusSchema = z.enum(['invited', 'active', 'locked', 'deactivated'])

/**
 * `GET /v1/me` (M2-L4a, FR-1006): who the caller is, built from the guard's `Me`. No clinical data, no grants
 * (a break-glass grant carries patientId + reason), no links. Not `.strict()`: response schema, extra keys are dropped.
 */
export const meSchema = z.object({
  /** The caller's own account id (M3.14): the web greys out approving a value this account entered (D23). */
  id: idSchema,
  role: roleSchema,
  status: accountStatusSchema,
  name: z.string().min(1),
  teamIds: z.array(idSchema),
  /** Caregiver (M2-L8a): record codes of the `active` links, read from the DB on this request; staff: empty. */
  patientCodes: z.array(z.string()),
  /** Video visits can be booked on this server (ADR-019, OQ-107); false → clients do not offer them (HZ-63). */
  videoEnabled: z.boolean(),
})
export type MeResponse = z.infer<typeof meSchema>
