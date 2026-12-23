import type {
  PatientDetail,
  PatientList,
  PatientSummary,
  PatientTeamBody,
  PatientTeamResult,
  pageQuerySchema,
} from '@liver-care/contracts'
import { can, type Me } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { and, asc, count, eq, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { AUDIT, type Audit } from '../../platform/audit'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { scopeFilter, teamExists } from '../access'
import { patients } from './schema'

type Row = typeof patients.$inferSelect
type Page = z.output<typeof pageQuerySchema>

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
const notFound = () => new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })

@Injectable()
export class PatientsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
  ) {}

  /** In-scope page only: the scope is in the WHERE clause, so totalItems counts in-scope rows (FR-1006, HZ-54). */
  async findAll(me: Me, now: Date, { page, pageSize }: Page): Promise<PatientList> {
    const inScope = scopeFilter(me, now, patients.id)
    const [{ total }] = await this.db.select({ total: count() }).from(patients).where(inScope)
    const rows = await this.db
      .select()
      .from(patients)
      .where(inScope)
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
    if (!(await teamExists(this.db, teamId)))
      throw new HttpException(
        {
          code: 'VALIDATION_FAILED',
          message: 'Unknown team',
          details: [{ path: 'teamId', code: 'unknownTeam', message: 'Unknown team' }],
        },
        HttpStatus.BAD_REQUEST,
      )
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
        actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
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
      actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
      category: 'view',
      action,
      outcome,
      ...extra,
    })
  }
}
