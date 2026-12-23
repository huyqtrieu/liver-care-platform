import { z } from 'zod'
import { isoDateTimeSchema } from '../common/datetime'
import { idSchema } from '../common/ids'

export const staffRoleSchema = z.enum(['nurse', 'doctor', 'head', 'admin'])

/**
 * `POST /staff/invites` (FR-1004, M2-L14): admin invites a staff member. Teams are assigned after activation through
 * the head-approved request of M2-L15a, so they are not part of the invite.
 */
export const staffInviteBodySchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  title: z.string().trim().max(200).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9._-]{2,63}$/),
  /** Vietnamese mobile number, 10 digits starting with 0; the invite link goes there by SMS. */
  phone: z
    .string()
    .transform((s) => s.replace(/[\s.]/g, ''))
    .pipe(z.string().regex(/^0\d{9}$/)),
  role: staffRoleSchema,
})
export type StaffInviteBody = z.input<typeof staffInviteBodySchema>

/** `sent`: the link is on its way (admin role); `pendingApproval`: a clinical role waits for the head (`staff:approve`). */
export const staffInviteResultSchema = z.object({
  staffId: idSchema,
  status: z.enum(['sent', 'pendingApproval']),
  expiresAt: isoDateTimeSchema.nullable(),
})
export type StaffInviteResult = z.infer<typeof staffInviteResultSchema>

/** One request waiting for the head (M2-L14 invite; M2-L15a adds team assignment and MFA reset). */
export const staffApprovalSchema = z.object({
  id: idSchema,
  kind: z.enum(['invite']),
  target: z.object({ id: idSchema, name: z.string(), username: z.string(), role: staffRoleSchema }),
  requestedBy: z.object({ id: idSchema, name: z.string().nullable() }),
  requestedAt: isoDateTimeSchema,
})
export type StaffApproval = z.infer<typeof staffApprovalSchema>
export const staffApprovalListSchema = z.object({ data: z.array(staffApprovalSchema) })
export type StaffApprovalList = z.infer<typeof staffApprovalListSchema>
export const staffApprovalParamsSchema = z.object({ id: idSchema })

/** Activation link token (opaque, base64url). */
export const activationParamsSchema = z.object({ token: z.string().min(20).max(100) })

/** `GET /auth/activation/{token}`: who is being activated + the TOTP secret to enrol (token holder only). */
export const activationInfoSchema = z.object({
  name: z.string(),
  username: z.string(),
  role: staffRoleSchema,
  totpSecret: z.string(),
  otpauthUri: z.string(),
  pledgeVersion: z.number().int(),
  expiresAt: isoDateTimeSchema,
})
export type ActivationInfo = z.infer<typeof activationInfoSchema>

/** `POST /auth/activation/{token}`: password ≥ 12 (FR-1004), the first TOTP code, the pledge version signed. */
export const activationBodySchema = z.strictObject({
  password: z.string().min(12).max(256),
  code: z.string().regex(/^\d{6}$/),
  pledgeVersion: z.number().int(),
})
export type ActivationBody = z.input<typeof activationBodySchema>
