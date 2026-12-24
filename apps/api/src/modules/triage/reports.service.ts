import { createHash } from 'node:crypto'
import { idempotencyHeaderSchema, type SymptomReport } from '@liver-care/contracts'
import { can, type Me, type Perm } from '@liver-care/core'
import { ForbiddenException, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import { invalid, notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { type AlertOfReport, alertsOfReports, raiseAlert } from '../alerts'
import { patientCards } from '../patients'
import { classify, type ReportBody } from './classify'
import { symptomReports } from './schema'

export type ReportRow = typeof symptomReports.$inferSelect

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
