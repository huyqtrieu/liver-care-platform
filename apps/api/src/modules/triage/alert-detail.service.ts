import type { AlertDetail, AlertSummary, SymptomReportDetail } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { Inject, Injectable } from '@nestjs/common'
import { and, asc, count, eq, isNull, ne } from 'drizzle-orm'
import { notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { linkRelations, scopeFilter } from '../access'
import { alertDetail, alertSummary, alertsOfReports } from '../alerts'
import { accountNames, caregiverContact, staffAccounts } from '../identity'
import { patientCards, patientContacts } from '../patients'
import { type ReportRow, toReport, toReview, urgency, waiting } from './reports.service'
import { symptomReports, symptomReviews } from './schema'

const MAX_OTHERS = 20

/** What staff open to act on a report or its alert; `alerts` never calls back into this module (M5-L7a, D-17). */
@Injectable()
export class AlertDetailService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
  ) {}

  async summary(me: Me, now: Date): Promise<AlertSummary> {
    const scope = scopeFilter(me, now, symptomReports.patientId)
    const waitingWith = async (severity: ReturnType<typeof eq>) => {
      const [{ n }] = await this.db
        .select({ n: count() })
        .from(symptomReports)
        .where(and(waiting, severity, scope))
      return n
    }
    return {
      ...(await alertSummary(this.db, me, now)),
      unclassifiedReports: await waitingWith(isNull(symptomReports.severity)),
      cautionReports: await waitingWith(eq(symptomReports.severity, 'caution')),
    }
  }

  /** `GET /alerts/:id`. */
  async alert(me: Me, now: Date, id: string): Promise<AlertDetail> {
    const found = await alertDetail(this.db, me, now, id)
    const detail = found && (await this.open(me, now, found.alert.reportId, 'alert.read', id))
    if (!detail) return this.refuse(me, 'alert.read', id)
    return { ...found.alert, ...detail, escalations: found.escalations, sends: found.sends }
  }

  /** `GET /symptom-reports/:id`: reports without an alert need the phone numbers too (HZ-70). */
  async report(me: Me, now: Date, id: string): Promise<SymptomReportDetail> {
    return (await this.open(me, now, id, 'symptom.read', id)) ?? this.refuse(me, 'symptom.read', id)
  }

  private async refuse(me: Me, action: string, targetId: string): Promise<never> {
    await this.audit.record(this.db, { actor: actorOf(me), category: 'view', action, outcome: 'denied', targetId })
    throw notFound()
  }

  /** Phone numbers included, so every opening is audited, polling too (NFR-012). Undefined when out of scope. */
  private async open(
    me: Me,
    now: Date,
    reportId: string,
    action: string,
    targetId: string,
  ): Promise<SymptomReportDetail | undefined> {
    const [row] = await this.db
      .select()
      .from(symptomReports)
      .where(and(eq(symptomReports.id, reportId), scopeFilter(me, now, symptomReports.patientId)))
    const card = row && (await patientCards(this.db, [row.patientId])).get(row.patientId)
    if (!row || !card) return undefined
    const { patientId } = row
    const otherWaiting = and(eq(symptomReports.patientId, patientId), waiting, ne(symptomReports.id, row.id))
    const [{ total }] = await this.db.select({ total: count() }).from(symptomReports).where(otherWaiting)
    const others: ReportRow[] = await this.db
      .select()
      .from(symptomReports)
      .where(otherWaiting)
      .orderBy(urgency, asc(symptomReports.receivedAt))
      .limit(MAX_OTHERS)
    const alerts = await alertsOfReports(this.db, [row.id, ...others.map((r) => r.id)])
    const relations = await linkRelations(this.db, [...new Set([row, ...others].map((r) => r.submittedBy))])
    const reviews = await this.db
      .select()
      .from(symptomReviews)
      .where(eq(symptomReviews.reportId, row.id))
      .orderBy(asc(symptomReviews.at))
    const sender = await caregiverContact(this.db, this.crypto, row.submittedBy)
    const link = relations.get(`${row.submittedBy}:${patientId}`)
    const contacts = await patientContacts(this.db, this.crypto, patientId)
    const [doctor] = await staffAccounts(this.db, { ids: contacts.doctorId ? [contacts.doctorId] : [] }, now)
    const names = await accountNames(this.db, [...new Set(reviews.map((r) => r.by))])
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action,
      outcome: 'ok',
      patientId,
      targetId,
      detail: { fields: ['report', 'reporter.phone', 'emergencyContact'] },
    })
    return {
      patient: { id: patientId, code: card.code, fullName: card.name, dateOfBirth: card.dob },
      report: toReport(row, alerts.get(row.id), relations),
      alertId: alerts.get(row.id)?.id ?? null,
      otherReports: others.map((r) => toReport(r, alerts.get(r.id), relations)),
      otherReportsTotal: total,
      reporter: sender && { ...sender, relation: link?.relation ?? null, stillLinked: link?.active ?? false },
      emergencyContact: contacts.emergencyContact,
      contactsUnreadable: contacts.unreadable || sender?.phone === null,
      doctorName: doctor?.status === 'active' ? doctor.name : null,
      reviews: reviews.map((r) => toReview(r, names)),
    }
  }
}
