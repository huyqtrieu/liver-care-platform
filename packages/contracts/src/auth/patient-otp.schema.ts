import { z } from 'zod'
import { authTokensSchema } from './staff-auth.schema'

/** Vietnamese mobile number as typed: 0xxxxxxxxx, 84xxxxxxxxx or +84xxxxxxxxx; spaces and dots allowed. */
const phoneSchema = z.string().min(9).max(20)

/** `POST /auth/patient/otp` (FR-1005, M2-L8b): ask for a sign-in code by SMS. */
export const otpSendBodySchema = z.strictObject({ phone: phoneSchema })
export type OtpSendBody = z.input<typeof otpSendBodySchema>
/** Same answer whether or not an account has this number (no enumeration). */
export const otpSentSchema = z.object({ resendAfterSec: z.number().int() })
export type OtpSent = z.infer<typeof otpSentSchema>

/** `POST /auth/patient/otp/verify`: the 6-digit code from the SMS. */
export const otpVerifyBodySchema = z.strictObject({ phone: phoneSchema, code: z.string().regex(/^\d{6}$/) })
export type OtpVerifyBody = z.input<typeof otpVerifyBodySchema>

/** SRS 4.1 PatientLink statuses; M2-L8c picks the message for each. */
export const linkStatusSchema = z.enum(['invited', 'pending', 'active', 'reconfirm', 'revoked', 'expired'])

/**
 * Tokens of the new caregiver session (M2-L8a) + the status of every link of the account, without record ids, names
 * or codes (the records themselves come from `GET /me/records`, active links only).
 */
export const patientSignInSchema = authTokensSchema.extend({ linkStatuses: z.array(linkStatusSchema) })
export type PatientSignIn = z.infer<typeof patientSignInSchema>
