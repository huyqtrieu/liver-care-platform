import type {
  AppointmentDetail,
  AppointmentList,
  AppointmentResult,
  appointmentListQuerySchema,
  PatientAppointmentList,
} from '@liver-care/contracts'
import { can, type Me } from '@liver-care/core'
import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { and, asc, count, eq, gte, lt, type SQL } from 'drizzle-orm'
import type { z } from 'zod'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { scopeFilter } from '../access'
import { patientCards } from '../patients'
import { appointments } from './schema'

type Row = typeof appointments.$inferSelect
type Query = z.output<typeof appointmentListQuerySchema>

const toAppointment = (r: Row): AppointmentResult => ({
  id: r.id,
  patientId: r.patientId,
  at: r.at.toISOString(),
  kind: r.kind as AppointmentResult['kind'],
  mode: r.mode as AppointmentResult['mode'],
  status: r.status as AppointmentResult['status'],
  with: r.with,
  reason: r.reason,
  cancelledBy: r.cancelledBy,
  cancelReason: r.cancelReason,
  version: r.version,
})

// `from` inclusive, `to` exclusive, both instants (UTC), so back-to-back ranges never count a slot twice.
const filters = ({ status, from, to }: Query): SQL[] => [
  ...(status ? [eq(appointments.status, status)] : []),
  ...(from ? [gte(appointments.at, new Date(from))] : []),
  ...(to ? [lt(appointments.at, new Date(to))] : []),
]

// OQ-083 interim (D-07): out of scope looks exactly like missing, so an appointment's existence never leaks.
const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })

/** Read side of SRS 4 `Appointment` (M4-L5, FR-601, FR-602). Patient data only through the patients/access facades. */
@Injectable()
export class AppointmentsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  /**
   * Staff list (`appointment:manage`, D-12): scope in the WHERE clause, so totalItems counts in-scope rows (HZ-54).
   * `displayName` = card name — proposal from D-12, pending review-clinical (the other option is the code only).
   */
  async list(me: Me, now: Date, query: Query): Promise<AppointmentList> {
    const { rows, pagination } = await this.page(
      and(scopeFilter(me, now, appointments.patientId), ...filters(query)),
      query,
    )
    const cards = await patientCards(this.db, [...new Set(rows.map((r) => r.patientId))])
    const data = rows.flatMap((r) => {
      const card = cards.get(r.patientId)
      return card
        ? [{ ...toAppointment(r), patient: { id: r.patientId, code: card.code, displayName: card.name } }]
        : []
    })
    await this.record(me, 'appointment.list', 'ok', { detail: { count: data.length } })
    return { data, pagination }
  }

  /** One patient's appointments (`record:read`): missing or out-of-scope patient → 404, like `GET /patients/:id`. */
  async listForPatient(me: Me, now: Date, patientId: string, query: Query): Promise<PatientAppointmentList> {
    const card = (await patientCards(this.db, [patientId])).get(patientId)
    if (!card || !can(me, 'record:read', { id: patientId, teamId: card.teamId }, now)) {
      await this.record(me, 'appointment.list', 'denied', card ? { patientId } : { targetId: patientId })
      throw notFound()
    }
    const { rows, pagination } = await this.page(and(eq(appointments.patientId, patientId), ...filters(query)), query)
    await this.record(me, 'appointment.list', 'ok', { patientId, detail: { count: rows.length } })
    return { data: rows.map(toAppointment), pagination }
  }

  /** One appointment (`record:read` on its patient, D-12) with two identifiers for the room header (D-38). */
  async findOne(me: Me, now: Date, id: string): Promise<AppointmentDetail> {
    const [row] = await this.db.select().from(appointments).where(eq(appointments.id, id))
    const card = row && (await patientCards(this.db, [row.patientId])).get(row.patientId)
    if (!row || !card || !can(me, 'record:read', { id: row.patientId, teamId: card.teamId }, now)) {
      await this.record(me, 'appointment.read', 'denied', row ? { patientId: row.patientId } : { targetId: id })
      throw notFound()
    }
    await this.record(me, 'appointment.read', 'ok', { patientId: row.patientId, targetId: id })
    return {
      ...toAppointment(row),
      patient: { id: row.patientId, code: card.code, fullName: card.name, dateOfBirth: card.dob },
    }
  }

  private async page(where: SQL | undefined, { page, pageSize }: Query) {
    const [{ total }] = await this.db.select({ total: count() }).from(appointments).where(where)
    const rows = await this.db
      .select()
      .from(appointments)
      .where(where)
      .orderBy(asc(appointments.at), asc(appointments.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    return { rows, pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) } }
  }

  private record(
    me: Me,
    action: string,
    outcome: 'ok' | 'denied',
    extra: { patientId?: string; targetId?: string; detail?: { count: number } },
  ) {
    return this.audit.record(this.db, { actor: actorOf(me), category: 'view', action, outcome, ...extra })
  }
}
