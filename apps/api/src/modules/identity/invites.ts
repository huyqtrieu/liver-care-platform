import { randomBytes } from 'node:crypto'
import type {
  ActivationBody,
  ActivationInfo,
  StaffInviteBody,
  StaffInviteResult,
  StaffResendLinkResult,
} from '@liver-care/contracts'
import { authPolicy, type Me } from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common'
import { hash } from '@node-rs/argon2'
import { and, eq, gt, inArray, isNotNull, isNull, or } from 'drizzle-orm'
import { generateSecret, generateURI } from 'otplib'
import { invalid, notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db, type Tx } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { KEY_STORE, type KeyStore } from '../../platform/key-store'
import { describeError } from '../../platform/logging'
import { MESSAGE_SENDER, type MessageSender } from '../../platform/messages'
import { totpOk } from './mfa'
import { staffApprovals, staffInvites, staffUsers } from './schema'
import { takeSendSlot } from './send-limit'

type Role = StaffInviteBody['role']

const INVITE_MS = authPolicy.inviteTtlHours * 3_600_000
// FR-1004 / FR-901: an invite for a clinical role waits for the head. `head` counts too: it sees every record, so
// skipping the approval for it would be the easiest way around the rule (proposal, pending PO).
const NEEDS_APPROVAL: readonly Role[] = ['nurse', 'doctor', 'head']
const ACTIVATE_MAX_TRIES = 5
const triesKey = (inviteId: string) => `auth:activate-tries:${inviteId}`
/** An unused invite its account can still use: a first activation while `invited`, an MFA reset while `active`. */
const USABLE = and(
  isNull(staffInvites.usedAt),
  or(
    and(eq(staffInvites.purpose, 'activate'), eq(staffUsers.status, 'invited')),
    and(eq(staffInvites.purpose, 'mfaReset'), eq(staffUsers.status, 'active')),
  ),
)

/**
 * FR-1004 staff invites and activation, FR-901 approval of clinical invites (M2-L14). `staff_approvals` is the store of
 * requests waiting for the head; M2-L15a adds its own kinds.
 */
@Injectable()
export class InviteService {
  private readonly log = new Logger(InviteService.name)

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(KEY_STORE) private readonly store: KeyStore,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(MESSAGE_SENDER) private readonly messages: MessageSender,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async invite(me: Me, body: StaffInviteBody): Promise<StaffInviteResult> {
    const now = clock.now()
    const [taken] = await this.db
      .select({ id: staffUsers.id })
      .from(staffUsers)
      .where(eq(staffUsers.username, body.username))
    if (taken) throw invalid('username', 'taken', 'Username taken')
    const needsApproval = NEEDS_APPROVAL.includes(body.role)
    const sent = await this.db.transaction(async (tx) => {
      const [staff] = await tx
        .insert(staffUsers)
        .values({
          username: body.username,
          name: body.name,
          title: body.title || null,
          role: body.role,
          status: 'invited',
          invitedAt: now,
        })
        .returning({ id: staffUsers.id })
      // The phone is stored only encrypted + blind index, keyed to the row it belongs to (NFR-016).
      await tx
        .update(staffUsers)
        .set({
          phoneEnc: this.crypto.encrypt(body.phone, `staff_users.phone_enc:${staff.id}`),
          phoneHmac: this.crypto.phoneHmac(body.phone),
        })
        .where(eq(staffUsers.id, staff.id))
      const [invite] = await tx
        .insert(staffInvites)
        .values({ staffId: staff.id, invitedBy: me.id, createdAt: now })
        .returning({ id: staffInvites.id })
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: 'admin.staffInvite',
        outcome: 'ok',
        targetId: staff.id,
        detail: { fields: ['role'] },
      })
      if (needsApproval) {
        await tx
          .insert(staffApprovals)
          .values({ kind: 'invite', staffId: staff.id, requestedBy: me.id, createdAt: now })
        return { staffId: staff.id, link: null }
      }
      return { staffId: staff.id, link: await this.issue(tx, invite.id, staff.id, now) }
    })
    if (!sent.link) return { staffId: sent.staffId, status: 'pendingApproval', expiresAt: null }
    const delivery = await this.deliver({ ...sent.link, phone: body.phone })
    return {
      staffId: sent.staffId,
      status: delivery === 'sent' ? 'sent' : 'sendFailed',
      expiresAt: sent.link.expiresAt.toISOString(),
    }
  }

  /**
   * FR-1004 (AF-06, proposal pending PO): a new 72 h link in place of one sent before and not used, expired or not;
   * per person one a minute, five an hour.
   */
  async resendLink(me: Me, staffId: string): Promise<StaffResendLinkResult> {
    if (staffId === me.id) throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Not on yourself' })
    const now = clock.now()
    const { link, expiresAt } = await this.db.transaction(async (tx) => {
      const [staff] = await tx.select({ id: staffUsers.id }).from(staffUsers).where(eq(staffUsers.id, staffId))
      if (!staff) throw notFound()
      // Locks the invite row only, the first row `activate` writes: one waits for the other, no deadlock.
      const [invite] = await tx
        .select({ id: staffInvites.id })
        .from(staffInvites)
        .innerJoin(staffUsers, eq(staffUsers.id, staffInvites.staffId))
        .where(and(eq(staffInvites.staffId, staffId), isNotNull(staffInvites.sentAt), USABLE))
        .for('update', { of: staffInvites })
      if (!invite)
        throw new HttpException({ code: 'INVALID_TRANSITION', message: 'No link to send again' }, HttpStatus.CONFLICT)
      // Before the new token, so a refused resend leaves the current link working.
      await takeSendSlot(this.store, `auth:staff-link-sends:${staffId}`, now.getTime())
      const issued = await this.issue(tx, invite.id, staffId, now)
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: 'admin.staffResendLink',
        outcome: 'ok',
        targetId: staffId,
      })
      const link = await this.withPhone(tx, staffId, issued)
      // Before the commit: if the key store is down nothing changes, instead of a new link that is saved but never sent.
      await this.store.remove(triesKey(invite.id))
      return { link, expiresAt: issued.expiresAt }
    })
    return { link: await this.deliver(link), expiresAt: expiresAt.toISOString() }
  }

  /** The token holder sees whom the link is for and the TOTP secret to enrol. Any dead link: the same 404. */
  async info(token: string): Promise<ActivationInfo> {
    const { invite, staff } = await this.live(token)
    if (!invite.totpSecretEnc || !invite.expiresAt) throw notFound()
    const secret = this.crypto.decrypt(invite.totpSecretEnc, `staff_users.totp_secret_enc:${staff.id}`)
    return {
      name: staff.name,
      username: staff.username,
      role: staff.role as Role,
      totpSecret: secret,
      otpauthUri: generateURI({ issuer: 'Ghep Gan', label: staff.username, secret }),
      pledgeVersion: this.env.STAFF_PLEDGE_VERSION,
      expiresAt: invite.expiresAt.toISOString(),
    }
  }

  async activate(token: string, body: ActivationBody): Promise<void> {
    const now = clock.now()
    const { invite, staff } = await this.live(token)
    if (body.pledgeVersion !== this.env.STAFF_PLEDGE_VERSION)
      throw invalid('pledgeVersion', 'outdated', 'Pledge version is not the current one')
    // The link holder may guess codes: a few tries per invite, then the link stops (an admin resends it).
    const key = triesKey(invite.id)
    const tries = await this.store.increment(key, 86_400_000)
    if (tries > ACTIVATE_MAX_TRIES)
      throw new HttpException({ code: 'RATE_LIMITED', message: 'Too many codes' }, HttpStatus.TOO_MANY_REQUESTS)
    if (
      !invite.totpSecretEnc ||
      !(await totpOk(this.store, this.crypto, staff.id, invite.totpSecretEnc, body.code, now))
    )
      throw invalid('code', 'mismatch', 'Wrong code')
    const passwordHash = await hash(body.password)

    await this.db.transaction(async (tx) => {
      // Single use: only the request that marks the invite used goes on.
      const used = await tx
        .update(staffInvites)
        .set({ usedAt: now })
        .where(
          and(
            eq(staffInvites.id, invite.id),
            // A resend may have replaced the link since `live` read it.
            eq(staffInvites.tokenHash, this.crypto.hashToken(token)),
            isNull(staffInvites.usedAt),
            gt(staffInvites.expiresAt, now),
          ),
        )
        .returning({ id: staffInvites.id })
      if (!used.length) throw notFound()
      await tx
        .update(staffUsers)
        .set({
          passwordHash,
          totpSecretEnc: invite.totpSecretEnc,
          mfa: true,
          pledgeVersion: body.pledgeVersion,
          status: 'active',
          updatedAt: now,
        })
        .where(and(eq(staffUsers.id, staff.id), inArray(staffUsers.status, ['invited', 'active'])))
      await this.audit.record(tx, {
        actor: { kind: 'staff', id: staff.id, name: staff.name, role: staff.role },
        category: 'admin',
        action: invite.purpose === 'mfaReset' ? 'admin.staffMfaReenrol' : 'admin.staffActivate',
        outcome: 'ok',
        targetId: staff.id,
      })
    })
    await this.store.remove(key)
  }

  /** An approved invite (M2-L14): new link for its unused invite row, or nothing when the row is gone. */
  async sendInvite(tx: Tx, staffId: string, now: Date) {
    const [invite] = await tx
      .select({ id: staffInvites.id })
      .from(staffInvites)
      .where(and(eq(staffInvites.staffId, staffId), eq(staffInvites.purpose, 'activate'), isNull(staffInvites.usedAt)))
    return invite ? this.withPhone(tx, staffId, await this.issue(tx, invite.id, staffId, now)) : undefined
  }

  /**
   * An approved MFA reset (M2-L15a): the account keeps its status but has no TOTP until the person sets password and
   * TOTP again through a new single-use link (same activation page, purpose `mfaReset`).
   */
  async sendMfaReset(tx: Tx, staffId: string, requestedBy: string, now: Date) {
    await tx
      .update(staffInvites)
      .set({ usedAt: now })
      .where(and(eq(staffInvites.staffId, staffId), isNull(staffInvites.usedAt)))
    const [invite] = await tx
      .insert(staffInvites)
      .values({ staffId, invitedBy: requestedBy, purpose: 'mfaReset', createdAt: now })
      .returning({ id: staffInvites.id })
    return this.withPhone(tx, staffId, await this.issue(tx, invite.id, staffId, now))
  }

  /**
   * SMS the link; call after the transaction that made it committed. Never throws: everything is saved by then, so a
   * failure (or an account without a phone) is an answer and an admin can resend.
   */
  async deliver(link: { phone: string; token: string } | undefined): Promise<'sent' | 'failed'> {
    if (!link) return 'failed'
    try {
      // The link is the secret: never logged.
      const url = `${this.env.WEB_PUBLIC_URL}/activate/${link.token}`
      const hours = String(authPolicy.inviteTtlHours)
      await this.messages.send(link.phone, {
        kind: 'staffLink',
        // No diacritics: one GSM-7 segment.
        text: `Moi kich hoat tai khoan Ghep Gan: ${url} (het han sau ${hours} gio)`,
        params: { url, hours },
      })
      return 'sent'
    } catch (err) {
      this.log.error(`Staff link not sent: ${describeError(err)}`)
      return 'failed'
    }
  }

  private async withPhone(tx: Tx, staffId: string, link: { token: string; expiresAt: Date }) {
    const [staff] = await tx
      .select({ phoneEnc: staffUsers.phoneEnc })
      .from(staffUsers)
      .where(eq(staffUsers.id, staffId))
    if (!staff?.phoneEnc) return undefined
    return { ...link, phone: this.crypto.decrypt(staff.phoneEnc, `staff_users.phone_enc:${staffId}`) }
  }

  /** New token + TOTP secret, valid 72 h from now; replaces any earlier link of the same invite. */
  private async issue(tx: Tx, inviteId: string, staffId: string, now: Date) {
    const token = randomBytes(32).toString('base64url')
    const expiresAt = new Date(now.getTime() + INVITE_MS)
    await tx
      .update(staffInvites)
      .set({
        tokenHash: this.crypto.hashToken(token),
        totpSecretEnc: this.crypto.encrypt(generateSecret(), `staff_users.totp_secret_enc:${staffId}`),
        sentAt: now,
        expiresAt,
      })
      .where(eq(staffInvites.id, inviteId))
    return { token, expiresAt }
  }

  /** A sent, unused, unexpired link: a first activation of an `invited` account or an MFA reset of an `active` one. */
  private async live(token: string) {
    const now = clock.now()
    const [row] = await this.db
      .select({ invite: staffInvites, staff: staffUsers })
      .from(staffInvites)
      .innerJoin(staffUsers, eq(staffUsers.id, staffInvites.staffId))
      .where(and(eq(staffInvites.tokenHash, this.crypto.hashToken(token)), gt(staffInvites.expiresAt, now), USABLE))
    if (!row) throw notFound()
    return row
  }
}
