import type { AlertDetail, AlertSummary } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { Inject, Injectable } from '@nestjs/common'
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import { notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { linkRelation, scopeFilter } from '../access'
import { alertDetail, alertSummary, alertsOfReports } from '../alerts'
import { accountNames, caregiverContact } from '../identity'
import { patientCards, patientContacts } from '../patients'
import { toReport, waiting } from './reports.service'
import { symptomReports, symptomReviews } from './schema'

/** The two alert routes that need report data; `alerts` never calls back into this module (M5-L7a, D-17). */
@Injectable()
export class AlertDetailService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
  ) {}

  async summary(me: Me, now: Date): Promise<AlertSummary> {
    const [{ unclassifiedReports }] = await this.db
      .select({ unclassifiedReports: count() })
      .from(symptomReports)
      .where(and(waiting, isNull(symptomReports.severity), scopeFilter(me, now, symptomReports.patientId)))
    return { ...(await alertSummary(this.db, me, now)), unclassifiedReports }
  }

  /** Everything needed to act on one alert, phone numbers included, so every opening is audited (NFR-012). */
  async detail(me: Me, now: Date, id: string): Promise<AlertDetail> {
    const actor = actorOf(me)
    const found = await alertDetail(this.db, me, now, id)
    const [row] = found
      ? await this.db.select().from(symptomReports).where(eq(symptomReports.id, found.alert.reportId))
      : []
    const card = row && (await patientCards(this.db, [row.patientId])).get(row.patientId)
    if (!found || !row || !card) {
      await this.audit.record(this.db, {
        actor,
        category: 'view',
        action: 'alert.read',
        outcome: 'denied',
        targetId: id,
      })
      throw notFound()
    }
    const { patientId } = row
    const waitingReports = await this.db
      .select()
      .from(symptomReports)
      .where(and(eq(symptomReports.patientId, patientId), waiting))
      .orderBy(asc(symptomReports.receivedAt))
    const others = waitingReports.filter((r) => r.id !== row.id)
    const alerts = await alertsOfReports(this.db, [row.id, ...others.map((r) => r.id)])
    const reviews = await this.db
      .select()
      .from(symptomReviews)
      .where(eq(symptomReviews.reportId, row.id))
      .orderBy(asc(symptomReviews.at))
    const reporter = await caregiverContact(this.db, this.crypto, row.submittedBy)
    const { doctorId, emergencyContact } = await patientContacts(this.db, this.crypto, patientId)
    const names = await accountNames(this.db, [...reviews.map((r) => r.by), ...(doctorId ? [doctorId] : [])])
    await this.audit.record(this.db, {
      actor,
      category: 'view',
      action: 'alert.read',
      outcome: 'ok',
      patientId,
      targetId: id,
      detail: { fields: ['report', 'reporter.phone', 'emergencyContact'] },
    })
    return {
      ...found.alert,
      patient: { id: patientId, code: card.code, fullName: card.name, dateOfBirth: card.dob },
      report: toReport(row, alerts.get(row.id)),
      otherReports: others.map((r) => toReport(r, alerts.get(r.id))),
      reporter: reporter && {
        ...reporter,
        relation: (await linkRelation(this.db, row.submittedBy, patientId)) ?? 'Người nhà',
      },
      emergencyContact,
      doctorName: (doctorId && names.get(doctorId)) || null,
      escalations: found.escalations,
      reviews: reviews.map((r) => ({
        by: names.get(r.by) ?? '—',
        at: r.at.toISOString(),
        outcome: r.outcome as AlertDetail['reviews'][number]['outcome'],
      })),
    }
  }
}
