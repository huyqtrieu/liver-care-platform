import type {
  AccessGrantResult,
  BreakGlassBody,
  GrantReview,
  GrantReviewBody,
  GrantReviewList,
  grantReviewListQuerySchema,
} from '@liver-care/contracts'
import { authPolicy, type Me } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { and, count, desc, eq, gt, gte, isNotNull, isNull, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { AUDIT, type Audit } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { accountNames } from '../identity'
import { patientCodes } from '../patients'
import { accessGrants } from './schema'

type Grant = typeof accessGrants.$inferSelect
type Query = z.output<typeof grantReviewListQuerySchema>

const HOUR = 3_600_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })
const ended = (message: string) => new HttpException({ code: 'INVALID_TRANSITION', message }, HttpStatus.CONFLICT)
const iso = (d: Date | null) => d?.toISOString() ?? null
const toResult = (g: Grant): AccessGrantResult => ({
  id: g.id,
  patientId: g.patientId,
  grantedAt: g.grantedAt.toISOString(),
  expiresAt: g.expiresAt.toISOString(),
  revokedAt: iso(g.revokedAt),
})

/**
 * FR-1007 (M2-L13): break-glass grants. `loadMe` reads them from the DB on every request, so creating or ending one
 * takes effect on the caller's next request (HZ-51). The reason stays in the grant, never in the audit row.
 */
@Injectable()
export class GrantsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async create(me: Me, now: Date, { patientId, reason }: BreakGlassBody): Promise<AccessGrantResult> {
    const limit = this.env.BREAK_GLASS_DAILY_LIMIT
    if (limit > 0) {
      const [{ n }] = await this.db
        .select({ n: count() })
        .from(accessGrants)
        .where(and(eq(accessGrants.staffId, me.id), gte(accessGrants.grantedAt, new Date(now.getTime() - 24 * HOUR))))
      if (n >= limit)
        throw new HttpException(
          { code: 'RATE_LIMITED', message: 'Break-glass limit reached' },
          HttpStatus.TOO_MANY_REQUESTS,
        )
    }
    try {
      return await this.db.transaction(async (tx) => {
        const [g] = await tx
          .insert(accessGrants)
          .values({
            staffId: me.id,
            patientId,
            kind: 'breakGlass',
            reason: reason.trim(),
            grantedAt: now,
            expiresAt: new Date(now.getTime() + authPolicy.breakGlassHours * HOUR),
          })
          .returning()
        await this.record(tx, me, 'access.breakGlass', g)
        return toResult(g)
      })
    } catch (e) {
      // Foreign key on patient_id: no such record (same answer as out of scope elsewhere, OQ-083).
      if ((e as { cause?: { code?: string } }).cause?.code === '23503' || (e as { code?: string }).code === '23503')
        throw notFound()
      throw e
    }
  }

  /** GAP-22: only the creator ends a grant early (anyone else: proposal, waiting for PO + department). */
  async revoke(me: Me, now: Date, id: string): Promise<AccessGrantResult> {
    return this.db.transaction(async (tx) => {
      const [g] = await tx
        .update(accessGrants)
        .set({ revokedAt: now })
        .where(
          and(
            eq(accessGrants.id, id),
            eq(accessGrants.staffId, me.id),
            isNull(accessGrants.revokedAt),
            gt(accessGrants.expiresAt, now),
          ),
        )
        .returning()
      if (!g) {
        const [own] = await tx
          .select({ id: accessGrants.id })
          .from(accessGrants)
          .where(and(eq(accessGrants.id, id), eq(accessGrants.staffId, me.id)))
        if (!own) throw notFound()
        throw ended('The grant has already ended')
      }
      await this.record(tx, me, 'access.breakGlassRevoked', g)
      return toResult(g)
    })
  }

  /** Newest first, keyset on (granted_at, id) like the audit log; reading the first page leaves an audit row. */
  async list(me: Me, now: Date, { pending, cursor, limit }: Query): Promise<GrantReviewList> {
    if (cursor !== undefined && !UUID.test(cursor))
      throw new HttpException(
        {
          code: 'VALIDATION_FAILED',
          message: 'Invalid cursor',
          details: [{ path: 'cursor', code: 'invalid', message: 'Invalid cursor' }],
        },
        HttpStatus.BAD_REQUEST,
      )
    const rows = await this.db
      .select()
      .from(accessGrants)
      .where(
        and(
          pending === undefined
            ? undefined
            : pending
              ? isNull(accessGrants.reviewedAt)
              : isNotNull(accessGrants.reviewedAt),
          cursor
            ? sql`(${accessGrants.grantedAt}, ${accessGrants.id}) < (SELECT g.granted_at, g.id FROM access_grants g WHERE g.id = ${cursor})`
            : undefined,
        ),
      )
      .orderBy(desc(accessGrants.grantedAt), desc(accessGrants.id))
      .limit(limit + 1)
    const page = rows.slice(0, limit)
    if (!cursor)
      await this.audit.record(this.db, {
        actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
        category: 'access',
        action: 'access.grantsView',
        outcome: 'ok',
        detail: { count: page.length },
      })
    const data = await this.toReviews(page, now)
    return { data, nextCursor: rows.length > limit ? page[page.length - 1].id : null }
  }

  /** Head records the review once; a second review of the same grant → 409. */
  async review(me: Me, now: Date, id: string, { note }: GrantReviewBody): Promise<GrantReview> {
    return this.db.transaction(async (tx) => {
      const [g] = await tx
        .update(accessGrants)
        .set({ reviewedBy: me.id, reviewedAt: now, reviewNote: note?.trim() || null })
        .where(and(eq(accessGrants.id, id), isNull(accessGrants.reviewedAt)))
        .returning()
      if (!g) {
        const [exists] = await tx.select({ id: accessGrants.id }).from(accessGrants).where(eq(accessGrants.id, id))
        if (!exists) throw notFound()
        throw ended('The grant has already been reviewed')
      }
      await this.record(tx, me, 'access.breakGlassReviewed', g)
      return (await this.toReviews([g], now))[0]
    })
  }

  private record(tx: Parameters<Audit['record']>[0], me: Me, action: string, g: Grant) {
    return this.audit.record(tx, {
      actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
      category: 'access',
      action,
      outcome: 'ok',
      patientId: g.patientId,
      targetId: g.id,
    })
  }

  private async toReviews(rows: Grant[], now: Date): Promise<GrantReview[]> {
    const people = [...new Set(rows.flatMap((g) => (g.reviewedBy ? [g.staffId, g.reviewedBy] : [g.staffId])))]
    const [names, codes] = await Promise.all([
      accountNames(this.db, people),
      patientCodes(this.db, [...new Set(rows.map((g) => g.patientId))]),
    ])
    const overdueBefore = now.getTime() - this.env.BREAK_GLASS_REVIEW_HOURS * HOUR
    return rows.map((g) => ({
      id: g.id,
      patientCode: codes.get(g.patientId) ?? null,
      staff: { id: g.staffId, name: names.get(g.staffId) ?? null },
      reason: g.reason,
      grantedAt: g.grantedAt.toISOString(),
      expiresAt: g.expiresAt.toISOString(),
      revokedAt: iso(g.revokedAt),
      reviewedAt: iso(g.reviewedAt),
      reviewer: g.reviewedBy ? { id: g.reviewedBy, name: names.get(g.reviewedBy) ?? null } : null,
      reviewNote: g.reviewNote,
      overdue: !g.reviewedAt && g.grantedAt.getTime() < overdueBefore,
    }))
  }
}
