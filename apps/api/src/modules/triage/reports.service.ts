import { createHash, randomUUID } from 'node:crypto'
import {
  idempotencyHeaderSchema,
  type pageQuerySchema,
  type SymptomQueue,
  type SymptomReport,
  type SymptomReportList,
  type SymptomReview,
  type symptomReviewBodySchema,
} from '@liver-care/contracts'
import { symptomReviewedEvent } from '@liver-care/contracts/events'
import { can, type Me, type Perm } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { and, asc, count, desc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { invalid, invalidTransition, notFound } from '../../common/errors'
import { auditThisView } from '../../common/passive-views'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { publish } from '../../platform/outbox'
import { linkRelations, scopeFilter } from '../access'
import { type AlertOfReport, alertsOfReports, hasOpenAlert, raiseAlert, resolveAlert } from '../alerts'
import { accountNames } from '../identity'
import { patientCards } from '../patients'
import { classify, type ReportBody } from './classify'
import { symptomReports, symptomReviews } from './schema'

export type ReportRow = typeof symptomReports.$inferSelect
type Page = z.output<typeof pageQuerySchema>

/** Still needs staff (FR-205); a "no symptoms" check-in never does (FR-204). */
export const waiting = and(eq(symptomReports.status, 'new'), eq(symptomReports.noSymptoms, false))
// FR-205: danger always first. Unclassified next, because it may be danger (D-19, HZ-70).
// Among danger ones, those nobody took come first, or a page of taken ones would push a new one out of sight.
export const urgency = sql`case ${symptomReports.severity} when 'danger' then (case when ${hasOpenAlert(symptomReports.id)} then 0 else 1 end) when 'caution' then 3 when 'stable' then 4 else 2 end`

/** Contract shape. `relations` only for staff answers: families do not get to see which of them wrote what. */
export function toReport(
  r: ReportRow,
  alert: AlertOfReport | undefined,
  relations?: Awaited<ReturnType<typeof linkRelations>>,
): SymptomReport {
  return {
    id: r.id,
    patientId: r.patientId,
    at: r.at?.toISOString() ?? null,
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
    acknowledgedAt: alert?.ackAt?.toISOString() ?? null,
    handledAt: r.reviewedAt?.toISOString() ?? null,
    reportedBy: relations?.get(`${r.submittedBy}:${r.patientId}`)?.relation ?? null,
  }
}

export const toReview = (r: typeof symptomReviews.$inferSelect, names: Map<string, string>): SymptomReview => ({
  by: names.get(r.by) ?? '—',
  at: r.at.toISOString(),
  outcome: r.outcome as SymptomReview['outcome'],
})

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
    const resend = {
      submittedBy: me.id,
      patientId,
      idempotencyKey: header.data['idempotency-key'],
      // Key order comes from the schema, so equal bodies give equal text.
      bodyHash: createHash('sha256').update(JSON.stringify(body)).digest('hex'),
    }
    if (!(this.env.SYMPTOM_REPORTING_ENABLED ?? this.env.NODE_ENV !== 'production')) {
      // Stored before it closed, answer lost: saying "not received" now would be wrong.
      const stored = await this.stored(resend)
      if (stored) return stored
      throw new ServiceUnavailableException({ code: 'SERVICE_UNAVAILABLE', message: 'Symptom reporting is not open' })
    }
    const result = await classify(this.db, this.env, body)
    const row = await this.db.transaction(async (tx) => {
      // A resend on its way at the same time waits here for the first one to commit.
      const [created] = await tx
        .insert(symptomReports)
        .values({
          ...body,
          ...result,
          ...resend,
          symptoms: [...new Set(body.symptoms)],
          // PostgreSQL text cannot hold NUL; a stray one must not cost the report.
          note: body.note?.replaceAll('\0', ''),
          at: body.at ? new Date(body.at) : null,
          receivedAt: now,
        })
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
        await raiseAlert(tx, this.audit, {
          reportId: created.id,
          patientId,
          receivedAt: now,
          reportedAt: created.at,
          reporter: me,
          onCall: this.env.ONCALL_GRANT_ENABLED,
        })
      return created
    })
    if (row) {
      if (row.severity === null) this.log.error(`report ${row.id} stored unclassified: no rule set in force`)
      return toReport(row, undefined)
    }
    // Not created, so the same report is there: the unique key said so.
    return (await this.stored(resend)) as SymptomReport
  }

  private async stored(
    resend: Pick<ReportRow, 'submittedBy' | 'patientId' | 'idempotencyKey' | 'bodyHash'>,
  ): Promise<SymptomReport | undefined> {
    const [row] = await this.db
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
    return row && toReport(row, (await alertsOfReports(this.db, [row.id])).get(row.id))
  }

  /** FR-204: every report of one record, newest first, for staff and linked caregivers. The family app polls it (M5-R1b). */
  async history(me: Me, now: Date, patientId: string, query: Page, passive: boolean): Promise<SymptomReportList> {
    await this.allowed(me, now, patientId, 'record:read', 'symptom.list')
    const { rows, pagination } = await this.page(eq(symptomReports.patientId, patientId), query, [
      desc(symptomReports.receivedAt),
      desc(symptomReports.id),
    ])
    const alerts = await alertsOfReports(
      this.db,
      rows.map((r) => r.id),
    )
    // Per record: a first look at a second child is always written down.
    if (auditThisView(passive, me.id, `symptom.list:${patientId}`, now))
      await this.viewed(me, 'symptom.list', rows.length, patientId)
    const relations =
      me.kind === 'staff' ? await linkRelations(this.db, [...new Set(rows.map((r) => r.submittedBy))]) : undefined
    return { data: rows.map((r) => toReport(r, alerts.get(r.id), relations)), pagination }
  }

  /**
   * FR-205: reports waiting for staff, one row per report, so a later mild one never hides a danger one (HZ-24). Longest
   * wait first within a severity (OQ-103, proposal). Audited like the alert list.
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
    const relations = await linkRelations(this.db, [...new Set(rows.map((r) => r.submittedBy))])
    const reviews = await this.lastReviews(rows.map((r) => r.id))
    const data = rows.flatMap((r) => {
      const card = cards.get(r.patientId)
      const alert = alerts.get(r.id)
      const patient = card && { id: r.patientId, code: card.code, displayName: card.name }
      const lastReview = reviews.get(r.id) ?? null
      return patient ? [{ ...toReport(r, alert, relations), patient, alertId: alert?.id ?? null, lastReview }] : []
    })
    if (auditThisView(passive, me.id, 'symptom.queue', now)) await this.viewed(me, 'symptom.queue', data.length)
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
      if (row.status === 'reviewed') {
        const [closing] = await tx
          .select()
          .from(symptomReviews)
          .where(eq(symptomReviews.reportId, id))
          .orderBy(desc(symptomReviews.at))
          .limit(1)
        // The same again is a lost answer; anything else would vanish silently behind somebody else's result.
        return closing?.by === me.id && closing.outcome === (outcome ?? null) ? row : 'closed'
      }
      const alert = (await alertsOfReports(tx, [id])).get(id)
      if (alert?.status === 'open') return 'open'
      if ((alert || row.severity === null) && !outcome)
        throw invalid('outcome', 'required', 'A danger or unclassified report needs an outcome')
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
    if (result === 'open' || result === 'closed') {
      const reason = result === 'open' ? 'alert:open' : `report:closed:outcome:${outcome ?? 'none'}`
      await this.audit.record(this.db, { ...about, actor, outcome: 'denied', reason })
      throw invalidTransition()
    }
    return toReport(result, (await alertsOfReports(this.db, [id])).get(id))
  }

  private async lastReviews(reportIds: string[]): Promise<Map<string, SymptomReview>> {
    if (!reportIds.length) return new Map()
    const rows = await this.db
      .select()
      .from(symptomReviews)
      .where(inArray(symptomReviews.reportId, reportIds))
      .orderBy(asc(symptomReviews.at))
    const names = await accountNames(this.db, [...new Set(rows.map((r) => r.by))])
    return new Map(rows.map((r) => [r.reportId, toReview(r, names)]))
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
