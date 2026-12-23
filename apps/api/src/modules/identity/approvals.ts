import { randomUUID } from 'node:crypto'
import type { StaffApprovalList, StaffList, StaffRequestResult } from '@liver-care/contracts'
import { staffTeamsApprovedEvent } from '@liver-care/contracts/events'
import type { Me } from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { and, asc, eq } from 'drizzle-orm'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { DB, type Db } from '../../platform/db'
import { publish } from '../../platform/outbox'
import { teamExists, teamRoster } from '../access'
import { InviteService } from './invites'
import { accountNames } from './names'
import { staffApprovals, staffUsers } from './schema'
import { TokenService } from './tokens'

type Kind = StaffApprovalList['data'][number]['kind']
type Role = StaffApprovalList['data'][number]['target']['role']

const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })
const denied = (message: string) => new ForbiddenException({ code: 'SCOPE_DENIED', message })
const conflict = (message: string) => new HttpException({ code: 'INVALID_TRANSITION', message }, HttpStatus.CONFLICT)
const invalid = (path: string, code: string, message: string) =>
  new HttpException({ code: 'VALIDATION_FAILED', message, details: [{ path, code, message }] }, HttpStatus.BAD_REQUEST)

/**
 * FR-901 two-person rule (M2-L14 invites, M2-L15a teams and MFA reset): an admin files a request, a head
 * (`staff:approve`) decides. Nobody decides their own request or a request about themselves, and nobody asks for
 * their own teams or MFA. Team sets reach `access` through `identity.staffTeamsApproved.v1` (ADR-017).
 */
@Injectable()
export class ApprovalService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    private readonly invites: InviteService,
    private readonly tokens: TokenService,
  ) {}

  /** Every staff account with its teams, for the admin pages (`user:read`). */
  async staff(): Promise<StaffList> {
    const [rows, roster] = await Promise.all([
      this.db.select().from(staffUsers).orderBy(asc(staffUsers.name), asc(staffUsers.id)),
      teamRoster(this.db),
    ])
    return {
      data: rows.map((s) => ({
        id: s.id,
        name: s.name,
        title: s.title,
        username: s.username,
        role: s.role as Role,
        status: s.status as StaffList['data'][number]['status'],
        mfa: s.mfa,
        teamIds: roster.filter((t) => t.staffIds.includes(s.id)).map((t) => t.id),
        lockedUntil: s.lockedUntil?.toISOString() ?? null,
        lockNeedsAdmin: s.lockNeedsAdmin,
      })),
    }
  }

  /** FR-902: the whole new team set of a nurse or doctor; nothing changes until a head approves. */
  async requestTeams(me: Me, staffId: string, teamIds: string[]): Promise<StaffRequestResult> {
    const target = await this.target(me, staffId)
    if (target.role !== 'nurse' && target.role !== 'doctor')
      throw invalid('role', 'notClinical', 'Only nurses and doctors belong to care teams')
    for (const [i, teamId] of teamIds.entries())
      if (!(await teamExists(this.db, teamId))) throw invalid(`teamIds.${i}`, 'unknownTeam', 'Unknown team')
    return this.file(me, staffId, 'teams', { teamIds: [...new Set(teamIds)] })
  }

  async requestMfaReset(me: Me, staffId: string): Promise<StaffRequestResult> {
    const target = await this.target(me, staffId)
    if (target.status === 'invited' || target.status === 'deactivated')
      throw invalid('status', target.status, 'The account has no MFA to reset')
    return this.file(me, staffId, 'mfaReset', null)
  }

  /** Requests waiting for a head, oldest first; team requests carry the team names. */
  async pending(): Promise<StaffApprovalList> {
    const rows = await this.db
      .select({
        id: staffApprovals.id,
        kind: staffApprovals.kind,
        payload: staffApprovals.payload,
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
    const [names, roster] = await Promise.all([
      accountNames(this.db, [...new Set(rows.map((r) => r.requestedBy))]),
      teamRoster(this.db),
    ])
    return {
      data: rows.map((r) => {
        const teamIds = r.kind === 'teams' ? ((r.payload as { teamIds: string[] }).teamIds ?? []) : null
        return {
          id: r.id,
          kind: r.kind as Kind,
          teams: teamIds?.map((id) => ({ id, name: roster.find((t) => t.id === id)?.name ?? id })) ?? null,
          target: { id: r.targetId, name: r.name, username: r.username, role: r.role as Role },
          requestedBy: { id: r.requestedBy, name: names.get(r.requestedBy) ?? null },
          requestedAt: r.requestedAt.toISOString(),
        }
      }),
    }
  }

  /** Head decides. Approve: invite → link sent; teams → event to `access`; MFA reset → sessions end, new link. */
  async decide(me: Me, id: string, approve: boolean): Promise<void> {
    const now = clock.now()
    const [request] = await this.db.select().from(staffApprovals).where(eq(staffApprovals.id, id))
    if (!request) throw notFound()
    // Two people: whoever asked never decides (also a CHECK in the table); nobody decides about themselves.
    if (request.requestedBy === me.id) throw denied('Not on your own request')
    if (request.staffId === me.id) throw denied('Not on a request about yourself')
    const link = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(staffApprovals)
        .set({ status: approve ? 'approved' : 'rejected', decidedBy: me.id, decidedAt: now })
        .where(and(eq(staffApprovals.id, id), eq(staffApprovals.status, 'pending')))
        .returning()
      if (!row) throw conflict('Already decided')
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: approve ? 'admin.staffApprove' : 'admin.staffReject',
        outcome: 'ok',
        targetId: row.staffId,
        detail: { fields: [row.kind] },
      })
      if (!approve) {
        // A refused invite leaves no half-made account behind; refused team or MFA requests change nothing.
        if (row.kind === 'invite')
          await tx
            .update(staffUsers)
            .set({ status: 'deactivated', updatedAt: now })
            .where(eq(staffUsers.id, row.staffId))
        return undefined
      }
      switch (row.kind) {
        case 'invite':
          return this.invites.sendInvite(tx, row.staffId, now)
        case 'teams':
          await publish(tx, staffTeamsApprovedEvent, {
            id: randomUUID(),
            type: 'identity.staffTeamsApproved.v1',
            version: 1,
            occurredAt: now.toISOString(),
            aggregateId: row.staffId,
            // Approvals of one person are ordered by time; `access` ignores an older set arriving late.
            aggregateVersion: now.getTime(),
            actor: { kind: 'staff', id: me.id },
            correlationId: row.id,
            payload: { staffId: row.staffId, teamIds: (row.payload as { teamIds: string[] }).teamIds },
          })
          return undefined
        case 'mfaReset':
          await this.tokens.revokeSessions(tx, row.staffId, now)
          await tx
            .update(staffUsers)
            .set({ totpSecretEnc: null, mfa: false, updatedAt: now })
            .where(eq(staffUsers.id, row.staffId))
          return this.invites.sendMfaReset(tx, row.staffId, row.requestedBy, now)
      }
    })
    if (link) await this.invites.deliver(link.phone, link.token)
  }

  /** The account a request is about: it exists and is not the requester. */
  private async target(me: Me, staffId: string) {
    if (staffId === me.id) throw denied('Not on yourself')
    const [target] = await this.db
      .select({ role: staffUsers.role, status: staffUsers.status })
      .from(staffUsers)
      .where(eq(staffUsers.id, staffId))
    if (!target) throw notFound()
    return target
  }

  private async file(me: Me, staffId: string, kind: 'teams' | 'mfaReset', payload: object | null) {
    return this.db.transaction(async (tx) => {
      const [open] = await tx
        .select({ id: staffApprovals.id })
        .from(staffApprovals)
        .where(
          and(eq(staffApprovals.staffId, staffId), eq(staffApprovals.kind, kind), eq(staffApprovals.status, 'pending')),
        )
      if (open) throw conflict('A request of this kind is already waiting')
      const [row] = await tx
        .insert(staffApprovals)
        .values({ kind, staffId, requestedBy: me.id, payload })
        .returning({ id: staffApprovals.id })
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'admin',
        action: kind === 'teams' ? 'admin.staffTeamsRequest' : 'admin.staffMfaResetRequest',
        outcome: 'ok',
        targetId: staffId,
      })
      return { approvalId: row.id }
    })
  }
}
