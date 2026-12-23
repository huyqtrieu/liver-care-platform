import {
  type PatientCreateBody,
  type PatientDetail,
  type PatientImportResult,
  patientCreateBodySchema,
} from '@liver-care/contracts'
import { type Me, normName, parseCsv } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { eq, sql } from 'drizzle-orm'
import { AUDIT, type Audit } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { teamExists, teamRoster } from '../access'
import { PatientsService } from './patients.service'
import { patients } from './schema'

type FieldError = { field: string; code: string }
type Row = typeof patients.$inferSelect

const MAX_ROWS = 1000
// Interim CSV template (OQ-022, not approved): header → body field.
const COLUMNS = {
  hoTen: 'name',
  ngaySinh: 'dob',
  gioiTinh: 'sex',
  chanDoan: 'diagnosis',
  nhom: 'teamId',
  maBV: 'hospitalCode',
  maHoSo: 'code',
} as const
const REQUIRED = ['hoTen', 'ngaySinh', 'gioiTinh', 'chanDoan', 'nhom'] as const
const FIELD_TO_COLUMN = Object.fromEntries(Object.entries(COLUMNS).map(([c, f]) => [f, c])) as Record<string, string>

const plain = (s: string) => normName(s, false)
const invalid = (details: FieldError[], message = 'Invalid patient') =>
  new HttpException(
    { code: 'VALIDATION_FAILED', message, details: details.map((d) => ({ path: d.field, code: d.code, message })) },
    HttpStatus.BAD_REQUEST,
  )
// DD/MM/YYYY (how the department writes dates) or ISO; anything else is left for the contract to reject.
const isoDate = (s: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s.trim()
}
const sexOf = (s: string) => ({ nam: 'nam', nu: 'nu' })[plain(s)] ?? s.trim()

/** FR-109 (M2-L16): new records one by one or from a CSV, with the duplicate rules of PATIENT_DUPLICATE_RULES. */
@Injectable()
export class PatientIntakeService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
    private readonly patientsService: PatientsService,
  ) {}

  async create(me: Me, body: PatientCreateBody): Promise<PatientDetail> {
    if (!(await teamExists(this.db, body.teamId))) throw invalid([{ field: 'teamId', code: 'unknownTeam' }])
    if (!this.mayUseTeam(me, body.teamId))
      throw new HttpException({ code: 'SCOPE_DENIED', message: 'Not your care team' }, HttpStatus.FORBIDDEN)
    const result = await this.tryCreate(me, body)
    if ('errors' in result) throw invalid(result.errors)
    return this.patientsService.toDetail(result.row)
  }

  async import(me: Me, csv: string): Promise<PatientImportResult> {
    let rows: string[][]
    try {
      rows = parseCsv(csv)
    } catch {
      throw invalid([{ field: 'csv', code: 'unreadable' }], 'Unreadable CSV')
    }
    const header = (rows[0] ?? []).map((h) => h.trim())
    const missing = REQUIRED.filter((c) => !header.includes(c))
    if (missing.length)
      throw invalid(
        missing.map((c) => ({ field: c, code: 'missingColumn' })),
        'Missing CSV columns',
      )
    if (rows.length - 1 > MAX_ROWS) throw invalid([{ field: 'csv', code: 'tooManyRows' }], 'Too many rows')

    const teams = new Map((await teamRoster(this.db)).map((t) => [plain(t.name), t.id]))
    const result: PatientImportResult = { created: [], failed: [] }
    for (const [i, cells] of rows.slice(1).entries()) {
      const row = i + 2 // file line of the record; line 1 is the header
      const raw: Record<string, string> = {}
      header.forEach((h, j) => {
        if (h in COLUMNS && cells[j]?.trim()) raw[COLUMNS[h as keyof typeof COLUMNS]] = cells[j].trim()
      })
      const teamId = raw.teamId === undefined ? undefined : teams.get(plain(raw.teamId))
      const parsed = patientCreateBodySchema.safeParse({
        ...raw,
        dob: raw.dob && isoDate(raw.dob),
        sex: raw.sex && sexOf(raw.sex),
        teamId: teamId ?? raw.teamId,
      })
      const errors: FieldError[] = []
      if (raw.teamId !== undefined && !teamId) errors.push({ field: 'nhom', code: 'unknownTeam' })
      else if (teamId && !this.mayUseTeam(me, teamId)) errors.push({ field: 'nhom', code: 'notYourTeam' })
      for (const x of parsed.success ? [] : parsed.error.issues) {
        const field = FIELD_TO_COLUMN[String(x.path[0])] ?? String(x.path[0])
        if (!errors.some((e) => e.field === field)) errors.push({ field, code: x.code })
      }
      if (errors.length || !parsed.success) {
        result.failed.push({ row, errors })
        continue
      }
      const outcome = await this.tryCreate(me, parsed.data)
      if ('errors' in outcome)
        result.failed.push({
          row,
          errors: outcome.errors.map((e) => ({ ...e, field: FIELD_TO_COLUMN[e.field] ?? e.field })),
        })
      else result.created.push({ row, id: outcome.row.id, code: outcome.row.code })
    }
    await this.audit.record(this.db, {
      actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
      category: 'edit',
      action: 'patient.import',
      outcome: 'ok',
      detail: { count: result.created.length },
    })
    return result
  }

  // Nurses and doctors create only for their own teams (else they could not open the record they made); head: any.
  private mayUseTeam = (me: Me, teamId: string) => me.role === 'head' || me.teamIds.includes(teamId)

  /** Checks, then inserts with the audit row in one transaction. Never says which existing record matched. */
  private async tryCreate(me: Me, body: PatientCreateBody): Promise<{ row: Row } | { errors: FieldError[] }> {
    const errors = await this.conflicts(body)
    if (errors.length) return { errors }
    try {
      const row = await this.db.transaction(async (tx) => {
        const code = body.code ?? (await this.nextCode())
        const [created] = await tx
          .insert(patients)
          .values({
            code,
            name: body.name,
            dob: body.dob,
            sex: body.sex,
            diagnosis: body.diagnosis,
            teamId: body.teamId,
            hospitalCode: body.hospitalCode ?? null,
          })
          .returning()
        await this.audit.record(tx, {
          actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
          category: 'edit',
          action: 'patient.create',
          outcome: 'ok',
          patientId: created.id,
          detail: { fields: Object.keys(body).filter((k) => body[k as keyof PatientCreateBody] !== undefined) },
        })
        return created
      })
      return { row }
    } catch (e) {
      // A parallel request took the same code or hospital code between the check and the insert.
      if ((e as { cause?: { code?: string } }).cause?.code === '23505' || (e as { code?: string }).code === '23505')
        return { errors: [{ field: 'patient', code: 'duplicateSuspected' }] }
      throw e
    }
  }

  private async conflicts(body: PatientCreateBody): Promise<FieldError[]> {
    const errors: FieldError[] = []
    if (body.dob > clock.now().toISOString().slice(0, 10)) errors.push({ field: 'dob', code: 'future' })
    if (body.code) {
      const [taken] = await this.db.select({ id: patients.id }).from(patients).where(eq(patients.code, body.code))
      if (taken) errors.push({ field: 'code', code: 'taken' })
    }
    const rules = this.env.PATIENT_DUPLICATE_RULES
    let suspected = false
    if (rules.includes('hospitalCode') && body.hospitalCode) {
      const [same] = await this.db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.hospitalCode, body.hospitalCode))
      suspected ||= !!same
    }
    if (rules.includes('nameDob')) {
      const sameDob = await this.db.select({ name: patients.name }).from(patients).where(eq(patients.dob, body.dob))
      suspected ||= sameDob.some((p) => plain(p.name) === plain(body.name))
    }
    if (suspected) errors.push({ field: 'patient', code: 'duplicateSuspected' })
    return errors
  }

  /** Server-made record code: PATIENT_CODE_PREFIX + 6-digit number; skips numbers someone already typed in. */
  private async nextCode(): Promise<string> {
    for (;;) {
      const { rows } = await this.db.execute<{ n: string }>(sql`select nextval('patient_code_seq') as n`)
      const code = `${this.env.PATIENT_CODE_PREFIX}${rows[0].n.padStart(6, '0')}`
      const [taken] = await this.db.select({ id: patients.id }).from(patients).where(eq(patients.code, code))
      if (!taken) return code
    }
  }
}
