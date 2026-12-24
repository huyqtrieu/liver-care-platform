import type {
  PatientDetail,
  PatientList,
  PatientSummary,
  PatientTeamBody,
  PatientTeamResult,
  patientListQuerySchema,
} from '@liver-care/contracts'
import { can, type Me, normName } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { type AnyColumn, and, asc, count, eq, or, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { invalid, notFound } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { scopeFilter, teamExists } from '../access'
import { patients } from './schema'

type Row = typeof patients.$inferSelect
type Query = z.output<typeof patientListQuerySchema>

/**
 * SQL twin of core `normName(s, false)`: no diacritics, đ → d, lower case. Needs no extension.
 * shortcut: unindexed scan; store the folded name with a pg_trgm index past ~10k records.
 */
const folded = (c: AnyColumn) =>
  sql`lower(translate(regexp_replace(normalize(${c}, NFD), '[\\u0300-\\u036f]', '', 'g'), 'Đđ', 'dd'))`

const toSummary = (r: Row): PatientSummary => ({
  id: r.id,
  code: r.code,
  name: r.name,
  dob: r.dob,
  sex: r.sex as PatientSummary['sex'],
  bloodGroup: r.bloodGroup,
  diagnosis: r.diagnosis,
  teamId: r.teamId,
  hospitalCode: r.hospitalCode,
  doctorId: r.doctorId,
  transplantedAt: r.transplantedAt?.toISOString() ?? null,
})

// OQ-083 interim (user 2026-12-23): out of scope looks exactly like missing, so a record's existence never leaks.
@Injectable()
export class PatientsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
  ) {}

  /** In-scope page only: the scope is in the WHERE clause, so totalItems counts in-scope rows (FR-1006, HZ-54). */
  async findAll(me: Me, now: Date, { page, pageSize, q }: Query): Promise<PatientList> {
    const like = q && `%${normName(q, false).replace(/[\\%_]/g, '\\$&')}%`
    const where = and(
      scopeFilter(me, now, patients.id),
      like ? or(sql`${folded(patients.code)} LIKE ${like}`, sql`${folded(patients.name)} LIKE ${like}`) : undefined,
    )
    const [{ total }] = await this.db.select({ total: count() }).from(patients).where(where)
    const rows = await this.db
      .select()
      .from(patients)
      .where(where)
      .orderBy(asc(patients.code), asc(patients.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    await this.record(me, 'record.list', 'ok', { detail: { count: rows.length } })
    return {
      data: rows.map(toSummary),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    }
  }

  /** One record, checked with can() at the same DB instant the list uses; missing and out of scope are both 404. */
  async findOne(me: Me, now: Date, id: string): Promise<PatientDetail> {
    const [row] = await this.db.select().from(patients).where(eq(patients.id, id))
    if (!row || !can(me, 'record:read', { id: row.id, teamId: row.teamId }, now)) {
      await this.record(me, 'record.read', 'denied', row ? { patientId: row.id } : { targetId: id })
      throw notFound()
    }
    await this.record(me, 'record.read', 'ok', { patientId: row.id })
    return this.toDetail(row)
  }

  /**
   * FR-902 (M2-L11): head moves the patient to another team. Access follows `teamId` through the scope view, so the
   * next request of either team already sees the change. Stale `version` → 409, never a silent overwrite.
   */
  async assignTeam(me: Me, id: string, { teamId, version }: PatientTeamBody): Promise<PatientTeamResult> {
    if (!(await teamExists(this.db, teamId))) throw invalid('teamId', 'unknownTeam', 'Unknown team')
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(patients)
        .set({ teamId, version: sql`${patients.version} + 1`, updatedAt: new Date() })
        .where(and(eq(patients.id, id), eq(patients.version, version)))
        .returning({ id: patients.id, teamId: patients.teamId, version: patients.version })
      if (!row) {
        const [exists] = await tx.select({ id: patients.id }).from(patients).where(eq(patients.id, id))
        if (!exists) throw notFound()
        throw new HttpException(
          { code: 'VERSION_CONFLICT', message: 'The record changed since it was read' },
          HttpStatus.CONFLICT,
        )
      }
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'edit',
        action: 'patient.assignTeam',
        outcome: 'ok',
        patientId: id,
        detail: { fields: ['teamId'] },
      })
      return row
    })
  }

  /** Contract shape of one record, address and insurance number decrypted (also used by the intake service). */
  toDetail(r: Row): PatientDetail {
    const open = (cipher: string | null, column: string) =>
      cipher ? this.crypto.decrypt(cipher, `patients.${column}:${r.id}`) : null
    const contact = open(r.emergencyContactEnc, 'emergency_contact_enc')
    return {
      ...toSummary(r),
      address: open(r.addressEnc, 'address_enc'),
      insuranceNo: open(r.insuranceNoEnc, 'insurance_no_enc'),
      kasaiDate: r.kasaiDate,
      weightKg: r.weightKg,
      heightCm: r.heightCm,
      growthZ: r.growthZ,
      // Known only through a verified PatientLink (FR-1501), which arrives with the patient-link slice.
      caregiver: null,
      emergencyContact: contact ? JSON.parse(contact) : null,
      version: r.version,
    }
  }

  private record(
    me: Me,
    action: string,
    outcome: 'ok' | 'denied',
    extra: { patientId?: string; targetId?: string; detail?: { count: number } },
  ) {
    return this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action,
      outcome,
      ...extra,
    })
  }
}
