import { randomBytes } from 'node:crypto'
import type {
  ActivationBody,
  ActivationInfo,
  StaffApprovalList,
  StaffInviteBody,
  StaffInviteResult,
} from '@liver-care/contracts'
import { authPolicy, type Me } from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { hash } from '@node-rs/argon2'
import { and, asc, eq, gt, isNull } from 'drizzle-orm'
import type Redis from 'ioredis'
import { generateSecret, generateURI } from 'otplib'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { REDIS } from '../../platform/redis'
import { SMS_SENDER, type SmsSender } from '../../platform/sms'
import { totpOk } from './mfa'
import { accountNames } from './names'
import { staffApprovals, staffInvites, staffUsers } from './schema'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Role = StaffInviteBody['role']

const INVITE_MS = authPolicy.inviteTtlHours * 3_600_000
// FR-1004 / FR-901: an invite for a clinical role waits for the head. `head` counts too: it sees every record, so
// skipping the approval for it would be the easiest way around the rule (proposal, pending PO + CSO).
const NEEDS_APPROVAL: readonly Role[] = ['nurse', 'doctor', 'head']
const ACTIVATE_MAX_TRIES = 5

const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })
const invalid = (path: string, code: string, message: string) =>
  new HttpException({ code: 'VALIDATION_FAILED', message, details: [{ path, code, message }] }, HttpStatus.BAD_REQUEST)
const decided = () => new HttpException({ code: 'INVALID_TRANSITION', message: 'Already decided' }, HttpStatus.CONFLICT)

/**
 * FR-1004 staff invites and activation, FR-901 approval of clinical invites (M2-L14). `staff_approvals` is the store of
 * requests waiting for the head; M2-L15a adds its own kinds.
 */
@Injectable()
export class InviteService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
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
    if (sent.link) await this.deliver(body.phone, sent.link.token)
    return {
      staffId: sent.staffId,
      status: sent.link ? 'sent' : 'pendingApproval',
      expiresAt: sent.link?.expiresAt.toISOString() ?? null,
    }
  }

  /** Requests waiting for a head, oldest first. */
  async pending(): Promise<StaffApprovalList> {
    const rows = await this.db
      .select({
        id: staffApprovals.id,
        kind: staffApprovals.kind,
        requestedBy: staffApprovals.requestedBy,
        requestedAt: staffApprovals.createdAt,
        targetId: staffUsers.id,
        name: staffUsers.name,
        username: staffUsers.username,
        role: staffUsers.role,
      })
      .from(staffApprovals)
      .innerJoin(staffUsers, eq(staffUsers.id, staffApprovals.staffId))
      .where(eq(staffApprovals.status, 'pending'))
      .orderBy(asc(staffApprovals.createdAt), asc(staffApprovals.id))
    const names = await accountNames(this.db, [...new Set(rows.map((r) => r.requestedBy))])
    return {
      data: rows.map((r) => ({
        id: r.id,
        kind: r.kind as 'invite',
        target: { id: r.targetId, name: r.name, username: r.username, role: r.role as Role },
        requestedBy: { id: r.requestedBy, name: names.get(r.requestedBy) ?? null },
        requestedAt: r.requestedAt.toISOString(),
      })),
    }
  }

  /** Head decides; an approved invite is sent, a rejected one leaves the account `deactivated`. */
  async decide(me: Me, id: string, approve: boolean): Promise<void> {
    const now = clock.now()
    const [request] = await this.db.select().from(staffApprovals).where(eq(staffApprovals.id, id))
    if (!request) throw notFound()
    // Two people: whoever asked never decides (also a CHECK in the table).
    if (request.requestedBy === me.id)
      throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Not on your own request' })
    const result = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(staffApprovals)
        .set({ status: approve ? 'approved' : 'rejected', decidedBy: me.id, decidedAt: now })
        .where(and(eq(staffApprovals.id, id), eq(staffApprovals.status, 'pending')))
        .returning()
      if (!row) throw decided()
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: approve ? 'admin.staffApprove' : 'admin.staffReject',
        outcome: 'ok',
        targetId: row.staffId,
        detail: { fields: [row.kind] },
      })
      if (!approve) {
        await tx.update(staffUsers).set({ status: 'deactivated', updatedAt: now }).where(eq(staffUsers.id, row.staffId))
        return undefined
      }
      const [invite] = await tx
        .select({ id: staffInvites.id })
        .from(staffInvites)
        .where(and(eq(staffInvites.staffId, row.staffId), isNull(staffInvites.usedAt)))
      const [staff] = await tx
        .select({ phoneEnc: staffUsers.phoneEnc })
        .from(staffUsers)
        .where(eq(staffUsers.id, row.staffId))
      if (!invite || !staff?.phoneEnc) return undefined
      const link = await this.issue(tx, invite.id, row.staffId, now)
      return { link, phone: this.crypto.decrypt(staff.phoneEnc, `staff_users.phone_enc:${row.staffId}`) }
    })
    if (result) await this.deliver(result.phone, result.link.token)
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
    // The link holder may guess codes: a few tries per invite, then the link stops (a new invite is needed).
    const key = `auth:activate-tries:${invite.id}`
    const [[, tries]] = (await this.redis.multi().incr(key).expire(key, 86_400).exec()) as [[null, number]]
    if (tries > ACTIVATE_MAX_TRIES)
      throw new HttpException({ code: 'RATE_LIMITED', message: 'Too many codes' }, HttpStatus.TOO_MANY_REQUESTS)
    if (
      !invite.totpSecretEnc ||
      !(await totpOk(this.redis, this.crypto, staff.id, invite.totpSecretEnc, body.code, now))
    )
      throw invalid('code', 'mismatch', 'Wrong code')
    const passwordHash = await hash(body.password)

    await this.db.transaction(async (tx) => {
      // Single use: only the request that marks the invite used goes on.
      const used = await tx
        .update(staffInvites)
        .set({ usedAt: now })
        .where(and(eq(staffInvites.id, invite.id), isNull(staffInvites.usedAt), gt(staffInvites.expiresAt, now)))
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
        .where(and(eq(staffUsers.id, staff.id), eq(staffUsers.status, 'invited')))
      await this.audit.record(tx, {
        actor: { kind: 'staff', id: staff.id, name: staff.name, role: staff.role },
        category: 'admin',
        action: 'admin.staffActivate',
        outcome: 'ok',
        targetId: staff.id,
      })
    })
    await this.redis.del(key)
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

  private deliver(phone: string, token: string) {
    // No diacritics: one GSM-7 segment. The link is the secret: never logged.
    return this.sms.send(
      phone,
      `Moi kich hoat tai khoan Ghep Gan: ${this.env.WEB_PUBLIC_URL}/activate/${token} (het han sau ${authPolicy.inviteTtlHours} gio)`,
    )
  }

  /** A sent, unused, unexpired invite of an `invited` account; anything else is the same 404. */
  private async live(token: string) {
    const now = clock.now()
    const [row] = await this.db
      .select({ invite: staffInvites, staff: staffUsers })
      .from(staffInvites)
      .innerJoin(staffUsers, eq(staffUsers.id, staffInvites.staffId))
      .where(
        and(
          eq(staffInvites.tokenHash, this.crypto.hashToken(token)),
          isNull(staffInvites.usedAt),
          gt(staffInvites.expiresAt, now),
          eq(staffUsers.status, 'invited'),
        ),
      )
    if (!row) throw notFound()
    return row
  }
}
