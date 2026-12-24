import { createHash, randomUUID } from 'node:crypto'
import {
  idempotencyHeaderSchema,
  type pageQuerySchema,
  type SymptomQueue,
  type SymptomReport,
  type SymptomReportList,
  type symptomReviewBodySchema,
} from '@liver-care/contracts'
import { symptomReviewedEvent } from '@liver-care/contracts/events'
import { can, type Me, type Perm } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { and, asc, count, desc, eq, type SQL, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { invalid, invalidTransition, notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { publish } from '../../platform/outbox'
import { scopeFilter } from '../access'
import { type AlertOfReport, alertsOfReports, raiseAlert, resolveAlert } from '../alerts'
import { patientCards } from '../patients'
import { classify, type ReportBody } from './classify'
import { symptomReports, symptomReviews } from './schema'

export type ReportRow = typeof symptomReports.$inferSelect
type Page = z.output<typeof pageQuerySchema>

/** Still needs staff (FR-205); a "no symptoms" check-in never does (FR-204). */
export const waiting = and(eq(symptomReports.status, 'new'), eq(symptomReports.noSymptoms, false))
// FR-205: danger always first. Unclassified next, because it may be danger (D-19, HZ-70).
const urgency = sql`case ${symptomReports.severity} when 'danger' then 0 when 'caution' then 2 when 'stable' then 3 else 1 end`

/** Contract shape; `seenAt` = the first time staff acknowledged or handled it, null while nobody has. */
export function toReport(r: ReportRow, alert: AlertOfReport | undefined): SymptomReport {
  const seen = [alert?.ackAt, r.reviewedAt].flatMap((d) => (d ? [d.getTime()] : []))
  return {
    id: r.id,
    patientId: r.patientId,
    at: r.at.toISOString(),
    symptoms: r.symptoms as SymptomReport['symptoms'],
    noSymptoms: r.noSymptoms,
    temperature: r.temperature ?? undefined,
    stoolColor: (r.stoolColor ?? undefined) as SymptomReport['stoolColor'],
    urine: (r.urine ?? undefined) as SymptomReport['urine'],
    appetite: (r.appetite ?? undefined) as SymptomReport['appetite'],
    note: r.note ?? undefined,
    photoCount: r.photoCount,
    status: r.status as SymptomReport['status'],
    receivedAt: r.receivedAt.toISOString(),
    severity: r.severity as SymptomReport['severity'],
    reasons: r.reasons,
    callNow: r.callNow,
    rulesetVersion: r.rulesetVersion,
    seenAt: seen.length ? new Date(Math.min(...seen)).toISOString() : null,
  }
}

/** Symptom reports of families (FR-201, FR-204, FR-205, FR-209; M5-L6b). */
@Injectable()
export class ReportsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private readonly log = new Logger(ReportsService.name)

  /**
   * Stores a report with its server-side severity and, when that is danger, the alert, in one transaction (FR-1207,
   * HZ-01). A valid report is never turned away for its clock, a missing consent (HZ-59) or how often one is sent.
   * Sending exactly the same again gives back the stored report; the same key with other content or another patient is
   * a new report (D-06, HZ-71).
   */
  async submit(
    me: Me,
    now: Date,
    patientId: string,
    key: string | undefined,
    body: ReportBody,
  ): Promise<SymptomReport> {
    await this.allowed(me, now, patientId, 'symptom:report', 'symptom.report')
    const header = idempotencyHeaderSchema.safeParse({ 'idempotency-key': key })
    if (!header.success) throw invalid('Idempotency-Key', 'required', 'Idempotency-Key must be a UUID')
    if (!(this.env.SYMPTOM_REPORTING_ENABLED ?? this.env.NODE_ENV !== 'production'))
      throw new ServiceUnavailableException({ code: 'SERVICE_UNAVAILABLE', message: 'Symptom reporting is not open' })
    const resend = {
      submittedBy: me.id,
      patientId,
      idempotencyKey: header.data['idempotency-key'],
      // Key order comes from the schema, so equal bodies give equal text.
      bodyHash: createHash('sha256').update(JSON.stringify(body)).digest('hex'),
    }
    const result = await classify(this.db, this.env, body)
    const row = await this.db.transaction(async (tx) => {
      // A resend on its way at the same time waits here for the first one to commit.
      const [created] = await tx
        .insert(symptomReports)
        .values({ ...body, ...result, ...resend, at: body.at ? new Date(body.at) : now, receivedAt: now })
        .onConflictDoNothing()
        .returning()
      if (!created) return undefined
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'edit',
        action: 'symptom.report',
        outcome: 'ok',
        patientId,
        targetId: created.id,
      })
      if (created.severity === 'danger')
        await raiseAlert(tx, this.audit, { reportId: created.id, patientId, receivedAt: now, reporter: me })
      return created
    })
    if (row) {
      if (row.severity === null) this.log.error(`report ${row.id} stored unclassified: no rule set in force`)
      return toReport(row, undefined)
    }
    const [stored] = await this.db
      .select()
      .from(symptomReports)
      .where(
        and(
          eq(symptomReports.submittedBy, resend.submittedBy),
          eq(symptomReports.patientId, resend.patientId),
          eq(symptomReports.idempotencyKey, resend.idempotencyKey),
          eq(symptomReports.bodyHash, resend.bodyHash),
        ),
      )
    return toReport(stored, (await alertsOfReports(this.db, [stored.id])).get(stored.id))
  }

  /** FR-204: every report of one record, newest first, for staff and linked caregivers. */
  async history(me: Me, now: Date, patientId: string, query: Page): Promise<SymptomReportList> {
    await this.allowed(me, now, patientId, 'record:read', 'symptom.list')
    const { rows, pagination } = await this.page(eq(symptomReports.patientId, patientId), query, [
      desc(symptomReports.receivedAt),
      desc(symptomReports.id),
    ])
    const alerts = await alertsOfReports(
      this.db,
      rows.map((r) => r.id),
    )
    await this.viewed(me, 'symptom.list', rows.length, patientId)
    return { data: rows.map((r) => toReport(r, alerts.get(r.id))), pagination }
  }

  /**
   * FR-205: reports waiting for staff, one row per report, so a later mild one never hides a danger one (HZ-24). Longest
   * wait first within a severity (OQ-103, proposal). Polling is not audited, like the alert list.
   */
  async queue(me: Me, now: Date, query: Page, passive: boolean): Promise<SymptomQueue> {
    const { rows, pagination } = await this.page(and(waiting, scopeFilter(me, now, symptomReports.patientId)), query, [
      urgency,
      asc(symptomReports.receivedAt),
      asc(symptomReports.id),
    ])
    const cards = await patientCards(this.db, [...new Set(rows.map((r) => r.patientId))])
    const alerts = await alertsOfReports(
      this.db,
      rows.map((r) => r.id),
    )
    const data = rows.flatMap((r) => {
      const card = cards.get(r.patientId)
      const alert = alerts.get(r.id)
      const patient = card && { id: r.patientId, code: card.code, displayName: card.name }
      return patient ? [{ ...toReport(r, alert), patient, alertId: alert?.id ?? null }] : []
    })
    if (!passive) await this.viewed(me, 'symptom.queue', data.length)
    return { data, pagination }
  }

  /**
   * Staff dealt with a report (FR-205, D-14): closes it and its alert together. An alert nobody acknowledged refuses
   * (D-04). `khongLienLacDuoc` is written down and leaves everything open: the family has not been reached (HZ-68).
   */
  async review(
    me: Me,
    now: Date,
    id: string,
    { outcome }: z.output<typeof symptomReviewBodySchema>,
  ): Promise<SymptomReport> {
    const [found] = await this.db.select().from(symptomReports).where(eq(symptomReports.id, id))
    const teamId = found && (await patientCards(this.db, [found.patientId])).get(found.patientId)?.teamId
    const actor = actorOf(me)
    const about = { category: 'edit' as const, action: 'symptom.review', targetId: id, patientId: found?.patientId }
    if (!found || !teamId || !can(me, 'symptom:review', { id: found.patientId, teamId }, now)) {
      await this.audit.record(this.db, { ...about, actor, outcome: 'denied' })
      throw notFound()
    }
    // Report first, then alert: acknowledging and the sweep lock the alert only, so nobody waits in a circle.
    const result = await this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(symptomReports).where(eq(symptomReports.id, id)).for('update')
      if (row.status === 'reviewed') return row
      const alert = (await alertsOfReports(tx, [id])).get(id)
      if (alert?.status === 'open') return 'open'
      if (alert && !outcome) throw invalid('outcome', 'required', 'A report with a danger alert needs an outcome')
      await tx.insert(symptomReviews).values({ reportId: id, by: me.id, at: now, outcome })
      await this.audit.record(tx, { ...about, actor, outcome: 'ok', reason: `outcome:${outcome ?? 'none'}` })
      if (outcome === 'khongLienLacDuoc') return row
      await resolveAlert(tx, this.audit, { reportId: id, me, now })
      const [reviewed] = await tx
        .update(symptomReports)
        .set({ status: 'reviewed', reviewedBy: me.id, reviewedAt: now })
        .where(eq(symptomReports.id, id))
        .returning()
      await publish(tx, symptomReviewedEvent, {
        id: randomUUID(),
        type: 'symptom.reviewed.v1',
        version: 1,
        occurredAt: now.toISOString(),
        aggregateId: id,
        // A report is reviewed once.
        aggregateVersion: 1,
        patientId: row.patientId,
        actor: { kind: actor.kind, id: me.id },
        correlationId: id,
        payload: { reportId: id },
      })
      return reviewed
    })
    if (result === 'open') {
      await this.audit.record(this.db, { ...about, actor, outcome: 'denied', reason: 'alert:open' })
      throw invalidTransition()
    }
    return toReport(result, (await alertsOfReports(this.db, [id])).get(id))
  }

  private async page(where: SQL | undefined, { page, pageSize }: Page, order: SQL[]) {
    const [{ total }] = await this.db.select({ total: count() }).from(symptomReports).where(where)
    const rows = await this.db
      .select()
      .from(symptomReports)
      .where(where)
      .orderBy(...order)
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    return { rows, pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) } }
  }

  private viewed(me: Me, action: string, n: number, patientId?: string) {
    return this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action,
      outcome: 'ok',
      patientId,
      detail: { count: n },
    })
  }

  /** Missing or out of scope → 404 (OQ-083); in scope without the permission, such as a `view` link → 403. */
  private async allowed(me: Me, now: Date, patientId: string, perm: Perm, action: string) {
    const teamId = (await patientCards(this.db, [patientId])).get(patientId)?.teamId
    const patient = teamId && { id: patientId, teamId }
    if (patient && can(me, perm, patient, now)) return
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: perm === 'record:read' ? 'view' : 'edit',
      action,
      outcome: 'denied',
      ...(teamId ? { patientId } : { targetId: patientId }),
    })
    if (patient && can(me, 'record:read', patient, now))
      throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Forbidden' })
    throw notFound()
  }
}
