import type { AlertList, AlertResult, alertListQuerySchema } from '@liver-care/contracts'
import { type AlertStatusValue, alertTransition, can, type Me } from '@liver-care/core'
import { Inject, Injectable } from '@nestjs/common'
import { and, asc, count, eq, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { invalidTransition, notFound } from '../../common/errors'
import { auditThisView } from '../../common/passive-views'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { scopeFilter } from '../access'
import { patientCards } from '../patients'
import { toAlerts } from './read'
import { dangerAlerts } from './schema'

/** List and acknowledge danger alerts (M5-L3, FR-1207, FR-1702). */
@Injectable()
export class AlertsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  /** Scope in the WHERE clause (HZ-54). Opening it is audited, polling thinned out. */
  async list(
    me: Me,
    now: Date,
    { status, page, pageSize }: z.output<typeof alertListQuerySchema>,
    passive: boolean,
  ): Promise<AlertList> {
    const where = and(
      scopeFilter(me, now, dangerAlerts.patientId),
      status ? eq(dangerAlerts.status, status) : undefined,
    )
    const [{ total }] = await this.db.select({ total: count() }).from(dangerAlerts).where(where)
    const rows = await this.db
      .select()
      .from(dangerAlerts)
      .where(where)
      // Longest wait first within a state (OQ-103, proposal waiting khoa).
      .orderBy(
        sql`case ${dangerAlerts.status} when 'open' then 0 when 'acknowledged' then 1 else 2 end`,
        asc(dangerAlerts.receivedAt),
        asc(dangerAlerts.id),
      )
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    const cards = await patientCards(this.db, [...new Set(rows.map((r) => r.patientId))])
    const data = (await toAlerts(this.db, now, rows)).flatMap((a) => {
      const card = cards.get(a.patientId)
      return card ? [{ ...a, patient: { id: a.patientId, code: card.code, displayName: card.name } }] : []
    })
    if (auditThisView(passive, me.id, 'alert.list', now))
      await this.audit.record(this.db, {
        actor: actorOf(me),
        category: 'view',
        action: 'alert.list',
        outcome: 'ok',
        detail: { count: data.length },
      })
    return { data, pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) } }
  }

  /**
   * SRS 4.1e `open` → `acknowledged`: stops the escalation. The row lock makes one of two people win; the other gets
   * the same answer with the winner's name (D-04). Missing or out of scope → 404 (OQ-083).
   */
  async ack(me: Me, now: Date, id: string): Promise<AlertResult> {
    const [found] = await this.db.select().from(dangerAlerts).where(eq(dangerAlerts.id, id))
    const teamId = found && (await patientCards(this.db, [found.patientId])).get(found.patientId)?.teamId
    const denied = (reason?: string) =>
      this.audit.record(this.db, {
        actor: actorOf(me),
        category: 'alert',
        action: 'alert.ack',
        outcome: 'denied',
        targetId: id,
        reason,
        ...(found && { patientId: found.patientId }),
      })
    if (!found || !teamId || !can(me, 'alert:ack', { id: found.patientId, teamId }, now)) {
      await denied()
      throw notFound()
    }
    const basis = me.role === 'head' ? 'head' : me.teamIds.includes(teamId) ? 'team' : 'breakGlass'
    const row = await this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(dangerAlerts).where(eq(dangerAlerts.id, id)).for('update')
      const decision = alertTransition(current.status as AlertStatusValue, 'ack')
      if (!decision.ok) return undefined
      if (decision.unchanged) return current
      const [updated] = await tx
        .update(dangerAlerts)
        .set({
          status: decision.to,
          ackBy: me.id,
          ackAt: now,
          escalateAt: null,
          version: sql`${dangerAlerts.version} + 1`,
        })
        .where(eq(dangerAlerts.id, id))
        .returning()
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'alert',
        action: 'alert.ack',
        outcome: 'ok',
        patientId: updated.patientId,
        targetId: id,
        // Who stopped the escalation, and by what right (OQ-105).
        reason: `level:${updated.level}:basis:${basis}`,
      })
      return updated
    })
    if (!row) {
      await denied('status:resolved')
      throw invalidTransition()
    }
    return (await toAlerts(this.db, now, [row]))[0]
  }
}
