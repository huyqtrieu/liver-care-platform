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

/**
 * `sent`: the link is on its way (admin role); `sendFailed`: account and link saved but the SMS failed, resend it;
 * `pendingApproval`: a clinical role waits for the head (`staff:approve`).
 */
export const staffInviteResultSchema = z.object({
  staffId: idSchema,
  status: z.enum(['sent', 'sendFailed', 'pendingApproval']),
  expiresAt: isoDateTimeSchema.nullable(),
})
export type StaffInviteResult = z.infer<typeof staffInviteResultSchema>

/** One request waiting for the head: an invite (M2-L14), a team set or an MFA reset (M2-L15a). */
export const staffApprovalSchema = z.object({
  id: idSchema,
  kind: z.enum(['invite', 'teams', 'mfaReset']),
  /** `teams` only: the whole new set of teams, with names (empty = no team). */
  teams: z.array(z.object({ id: idSchema, name: z.string() })).nullable(),
  target: z.object({ id: idSchema, name: z.string(), username: z.string(), role: staffRoleSchema }),
  requestedBy: z.object({ id: idSchema, name: z.string().nullable() }),
  requestedAt: isoDateTimeSchema,
})
export type StaffApproval = z.infer<typeof staffApprovalSchema>
export const staffApprovalListSchema = z.object({ data: z.array(staffApprovalSchema) })
export type StaffApprovalList = z.infer<typeof staffApprovalListSchema>
export const staffApprovalParamsSchema = z.object({ id: idSchema })

/** `POST /staff/approvals/{id}/approve`: the decision is saved; `none` = nothing to send (teams). */
export const staffApproveResultSchema = z.object({ link: z.enum(['sent', 'failed', 'none']) })
export type StaffApproveResult = z.infer<typeof staffApproveResultSchema>

/** `POST /staff/{id}/resend-link` (FR-1004): the new link replaces the old one even when its SMS failed. */
export const staffResendLinkResultSchema = z.object({ link: z.enum(['sent', 'failed']), expiresAt: isoDateTimeSchema })
export type StaffResendLinkResult = z.infer<typeof staffResendLinkResultSchema>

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

/** `GET /staff` (M2-L15a, `user:read`): every staff account for the admin pages; no patient data. */
export const staffListSchema = z.object({
  data: z.array(
    z.object({
      id: idSchema,
      name: z.string(),
      title: z.string().nullable(),
      username: z.string(),
      role: staffRoleSchema,
      status: z.enum(['invited', 'active', 'locked', 'deactivated']),
      mfa: z.boolean(),
      teamIds: z.array(idSchema),
      /** Automatic lock end (FR-1003) or a hard lock only an admin clears. */
      lockedUntil: isoDateTimeSchema.nullable(),
      lockNeedsAdmin: z.boolean(),
    }),
  ),
})
export type StaffList = z.infer<typeof staffListSchema>

/** `POST /staff/{id}/teams` (FR-901, FR-902): the whole new team set; takes effect after the head approves. */
export const staffTeamsBodySchema = z.strictObject({ teamIds: z.array(idSchema).max(20) })
export type StaffTeamsBody = z.input<typeof staffTeamsBodySchema>

/** A request filed for the head (202): it has no effect until approved. */
export const staffRequestResultSchema = z.object({ approvalId: idSchema })
export type StaffRequestResult = z.infer<typeof staffRequestResultSchema>
