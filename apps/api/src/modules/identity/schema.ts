import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

// Columns: SRS 4 `StaffUser` + FR-1001/1002/1009, NFR-013/016 (M1-L1b). DB names are snake_case via `casing`.
const at = () => timestamp({ withTimezone: true })

export const staffUsers = pgTable(
  'staff_users',
  {
    id: uuid().primaryKey().defaultRandom(),
    username: text().notNull().unique('staff_users_username_unique'),
    // argon2id PHC string; null until the invited account is activated (FR-1004).
    passwordHash: text(),
    role: text().notNull(),
    name: text().notNull(),
    title: text(),
    status: text().notNull().default('invited'),
    mfa: boolean().notNull().default(false),
    // Ciphertexts in the platform/crypto format (AES-256-GCM, keyId); never plaintext (NFR-016).
    totpSecretEnc: text(),
    phoneEnc: text(),
    phoneHmac: text(),
    lockedUntil: at(),
    // Third automatic lock within 24 h (FR-1003): only an admin unlock clears it, whatever `lockedUntil` says.
    lockNeedsAdmin: boolean().notNull().default(false),
    pledgeVersion: integer(),
    lastLoginAt: at(),
    invitedAt: at(),
    createdAt: at().notNull().defaultNow(),
    updatedAt: at().notNull().defaultNow(),
  },
  (t) => [
    // text + CHECK instead of pgEnum: widening a set later is a constraint swap, not ALTER TYPE.
    check('staff_users_role_check', sql`${t.role} in ('nurse', 'doctor', 'head', 'admin')`),
    check('staff_users_status_check', sql`${t.status} in ('invited', 'active', 'locked', 'deactivated')`),
    // The blind index must always describe the stored phone.
    check('staff_users_phone_pair_check', sql`(${t.phoneEnc} is null) = (${t.phoneHmac} is null)`),
    check('staff_users_mfa_secret_check', sql`not ${t.mfa} or ${t.totpSecretEnc} is not null`),
    index('staff_users_phone_hmac_idx').on(t.phoneHmac),
  ],
)

/** One row per staff login; its id is the refresh-token family and the access JWT `jti` (FR-1002). */
export const staffSessions = pgTable(
  'staff_sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    staffId: uuid()
      .notNull()
      .references(() => staffUsers.id),
    // Session cap `staffMaxHours` counts from here (SRS 6.8).
    startedAt: at().notNull().defaultNow(),
    // Only interactive requests move it (FR-1009, `X-Activity: passive`).
    lastActivityAt: at().notNull().defaultNow(),
    revokedAt: at(),
  },
  (t) => [index('staff_sessions_staff_id_idx').on(t.staffId)],
)

/** Opaque refresh tokens, stored only as HMAC-SHA256(pepper) hashes (NFR-013). A rotated token gets `revokedAt`;
 * presenting a token that has `revokedAt` is reuse and revokes the whole family (FR-1002). */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid().primaryKey().defaultRandom(),
    staffId: uuid()
      .notNull()
      .references(() => staffUsers.id),
    familyId: uuid()
      .notNull()
      .references(() => staffSessions.id),
    tokenHash: text().notNull().unique('refresh_tokens_token_hash_unique'),
    expiresAt: at().notNull(),
    revokedAt: at(),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [index('refresh_tokens_family_id_idx').on(t.familyId)],
)

/** Caregiver / adult-patient account (SRS 4 `PatientUser`, FR-1005). Sign-in by phone + OTP comes with M2-L8b. */
export const patientUsers = pgTable(
  'patient_users',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    // Ciphertext in the platform/crypto format + blind index for lookup by phone (NFR-016).
    phoneEnc: text().notNull(),
    phoneHmac: text().notNull().unique('patient_users_phone_hmac_unique'),
    // `hasPerm()` requires `active` (SRS 6.7).
    status: text().notNull().default('invited'),
    lastLoginAt: at(),
    // Unset until the privacy notice is accepted on first login (FR-1601).
    noticeAcceptedAt: at(),
    createdAt: at().notNull().defaultNow(),
    updatedAt: at().notNull().defaultNow(),
  },
  (t) => [check('patient_users_status_check', sql`${t.status} in ('invited', 'active', 'locked', 'deactivated')`)],
)

/**
 * One row per caregiver sign-in (M2-L8a, FR-1002, FR-1005); its id is the refresh family and the access JWT `jti`.
 * No idle lock and no 12 h cap (both staff-only, FR-1009 / SRS 6.8); the refresh token lives `patientRefreshDays`.
 * Sessions are started only by the OTP sign-in (M2-L8b).
 */
export const patientSessions = pgTable(
  'patient_sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => patientUsers.id),
    startedAt: at().notNull().defaultNow(),
    revokedAt: at(),
  },
  (t) => [index('patient_sessions_user_id_idx').on(t.userId)],
)

/** Caregiver refresh tokens: same rules as `refresh_tokens` (hash only, rotation, reuse revokes the family). */
export const patientRefreshTokens = pgTable(
  'patient_refresh_tokens',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => patientUsers.id),
    familyId: uuid()
      .notNull()
      .references(() => patientSessions.id),
    tokenHash: text().notNull().unique('patient_refresh_tokens_token_hash_unique'),
    expiresAt: at().notNull(),
    revokedAt: at(),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [index('patient_refresh_tokens_family_id_idx').on(t.familyId)],
)

/**
 * Staff invites (FR-1004, M2-L14): one per invited account. The token exists only once the invite is sent (at once for
 * an admin, after the head's approval for a clinical role); stored as a peppered hash, single use, 72 h. The TOTP
 * secret to enrol is made at send time, encrypted under the staff row's context so activation copies it as is.
 */
export const staffInvites = pgTable(
  'staff_invites',
  {
    id: uuid().primaryKey().defaultRandom(),
    staffId: uuid()
      .notNull()
      .references(() => staffUsers.id),
    invitedBy: uuid()
      .notNull()
      .references(() => staffUsers.id),
    tokenHash: text().unique('staff_invites_token_hash_unique'),
    // `activate` = first sign-up; `mfaReset` = an active account sets password and TOTP again (M2-L15a).
    purpose: text().notNull().default('activate'),
    totpSecretEnc: text(),
    createdAt: at().notNull().defaultNow(),
    sentAt: at(),
    expiresAt: at(),
    usedAt: at(),
  },
  (t) => [
    check('staff_invites_purpose_check', sql`${t.purpose} in ('activate', 'mfaReset')`),
    index('staff_invites_staff_id_idx').on(t.staffId),
  ],
)

/**
 * Requests that take effect only after a head approves them (FR-901 two-person rule, `staff:approve`). M2-L14 adds
 * `invite`; M2-L15a adds team assignment and MFA reset. The requester never decides their own request.
 */
export const staffApprovals = pgTable(
  'staff_approvals',
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text().notNull(),
    staffId: uuid()
      .notNull()
      .references(() => staffUsers.id),
    requestedBy: uuid()
      .notNull()
      .references(() => staffUsers.id),
    payload: jsonb(),
    status: text().notNull().default('pending'),
    decidedBy: uuid().references(() => staffUsers.id),
    decidedAt: at(),
    createdAt: at().notNull().defaultNow(),
  },
  (t) => [
    check('staff_approvals_kind_check', sql`${t.kind} in ('invite', 'teams', 'mfaReset')`),
    check('staff_approvals_status_check', sql`${t.status} in ('pending', 'approved', 'rejected')`),
    check('staff_approvals_not_self_check', sql`${t.decidedBy} is null or ${t.decidedBy} <> ${t.requestedBy}`),
    index('staff_approvals_status_idx').on(t.status),
    uniqueIndex('staff_approvals_one_pending_idx').on(t.staffId, t.kind).where(sql`${t.status} = 'pending'`),
  ],
)

/**
 * Phones that receive push (FR-1201, M5-L17a, D-27), one per app install. Kept next to the sessions because it goes in
 * the same transaction as the session it came with. `sessionId` names a row of `staff_sessions` or `patient_sessions`.
 */
export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid().primaryKey().defaultRandom(),
    token: text().notNull().unique('push_tokens_token_unique'),
    platform: text().notNull(),
    staffId: uuid().references(() => staffUsers.id),
    userId: uuid().references(() => patientUsers.id),
    sessionId: uuid().notNull(),
    // Hash of the key that lets the phone take itself off after signing out without a network.
    removeKeyHash: text().notNull().unique('push_tokens_remove_key_hash_unique'),
    // Last time the app registered; too old = the install is probably gone.
    seenAt: at().notNull().defaultNow(),
  },
  (t) => [
    check('push_tokens_owner_check', sql`(${t.staffId} is null) <> (${t.userId} is null)`),
    check('push_tokens_platform_check', sql`${t.platform} in ('ios', 'android')`),
    index('push_tokens_staff_id_idx').on(t.staffId),
    index('push_tokens_user_id_idx').on(t.userId),
    index('push_tokens_session_id_idx').on(t.sessionId),
  ],
)
