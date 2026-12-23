import type {
  ApproveLabResultBody,
  LabResult,
  LabResultList,
  labResultListQuerySchema,
  ManualLabEntryBody,
  pendingLabResultQuerySchema,
} from '@liver-care/contracts'
import {
  can,
  LAB_PLAUSIBLE_RANGES,
  type LabKey,
  type LabPlausibleRange,
  labKeys,
  type Me,
  normalizeLabValue,
  type Perm,
  scoreKind,
} from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, asc, count, desc, eq, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { scopeFilter } from '../access'
import { patientCards, patientTeamId } from '../patients'
import { labResults, medicalDocuments } from './schema'

type Row = typeof labResults.$inferSelect
type Query = z.output<typeof labResultListQuerySchema>
type Page = z.output<typeof pendingLabResultQuerySchema>
type Ranges = Readonly<Partial<Record<LabKey, LabPlausibleRange>>>

const isLabKey = (code: string): code is LabKey => (labKeys as readonly string[]).includes(code)
const outOfScope = () => new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Out of scope' })
const conflict = (code: 'INVALID_TRANSITION' | 'VERSION_CONFLICT', message: string) =>
  new HttpException({ code, message }, HttpStatus.CONFLICT)
const invalid = (path: string, code: string, message: string) =>
  new HttpException({ code: 'VALIDATION_FAILED', message, details: [{ path, code, message }] }, HttpStatus.BAD_REQUEST)

export const toLabResult = (r: Row): LabResult => ({
  id: r.id,
  patientId: r.patientId,
  code: r.code as LabResult['code'],
  value: r.value,
  unit: r.unit as LabResult['unit'],
  sampledAt: r.sampledAt,
  source: r.source as LabResult['source'],
  documentId: r.documentId,
  dialysis: r.dialysis,
  status: r.status as LabResult['status'],
  enteredBy: r.enteredBy,
  approvedBy: r.approvedBy,
  approvedAt: r.approvedAt?.toISOString() ?? null,
  version: r.version,
})

/**
 * FR-409 on a manual entry: canonical value + unit (M3.1), out-of-range only with the confirmation flag (D5), and
 * `dialysis` asked for creatinine when the patient is in the MELD group on the sample date (FR-302, HZ-19/20).
 */
export function normalizeEntry(
  body: ManualLabEntryBody,
  dob: string,
  ranges: Ranges = LAB_PLAUSIBLE_RANGES,
): { value: number; unit: LabResult['unit']; dialysis: boolean | null } {
  if (!isLabKey(body.code)) throw invalid('code', 'code', 'Chỉ số không có trong danh mục')
  const n = normalizeLabValue(body.code, body.value, body.unit, ranges)
  if (!n.ok)
    throw n.reason === 'unit'
      ? invalid('unit', 'unit', 'Đơn vị không dùng được cho chỉ số này')
      : invalid('value', 'value', 'Giá trị phải lớn hơn 0')
  if (n.needsConfirmation && !body.outOfRangeConfirmed)
    throw invalid('outOfRangeConfirmed', 'outOfRange', 'Giá trị ngoài miền hợp lý: cần xác nhận lại')
  const asked = body.code === 'creatinine' && scoreKind({ dob }, new Date(body.sampledAt)) === 'MELD'
  if (asked && body.dialysis === undefined) throw invalid('dialysis', 'required', 'Chọn tình trạng lọc máu (MELD)')
  return { value: n.value, unit: n.unit, dialysis: asked ? (body.dialysis ?? null) : null }
}

/**
 * FR-408 manual entry and the per-patient list (ADR-014). Missing and out-of-scope patients both answer 403
 * `SCOPE_DENIED`, as documents do. No AI gate: this is the fallback when OCR is off (FR-406).
 */
@Injectable()
export class LabResultsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async create(me: Me, now: Date, patientId: string, body: ManualLabEntryBody): Promise<LabResult> {
    await this.assertCan(me, now, patientId, 'record:edit', 'lab.manualEntry')
    const card = (await patientCards(this.db, [patientId])).get(patientId)
    if (!card) throw outOfScope()
    const entry = normalizeEntry(body, card.dob)
    if (body.documentId) {
      const [doc] = await this.db
        .select({ id: medicalDocuments.id })
        .from(medicalDocuments)
        .where(and(eq(medicalDocuments.id, body.documentId), eq(medicalDocuments.patientId, patientId)))
      if (!doc) throw invalid('documentId', 'documentId', 'Tài liệu đối chiếu không thuộc hồ sơ này')
    }
    // D23: with dual control off the entry is approved by the person who typed it.
    const approved = !this.env.LAB_DUAL_CONTROL
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(labResults)
        .values({
          patientId,
          code: body.code,
          ...entry,
          sampledAt: body.sampledAt,
          source: 'manual',
          documentId: body.documentId ?? null,
          status: approved ? 'approved' : 'pending',
          enteredBy: me.id,
          approvedBy: approved ? me.id : null,
          approvedAt: approved ? now : null,
        })
        .returning()
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'edit',
        action: 'lab.manualEntry',
        outcome: 'ok',
        patientId,
        targetId: row.id,
        detail: { fields: [row.code] },
      })
      return toLabResult(row)
    })
  }

  /** Approved values only unless `status=pending` is asked for (FR-408); pending needs `record:edit` on the patient. */
  async list(me: Me, now: Date, patientId: string, { page, pageSize, code, status }: Query): Promise<LabResultList> {
    await this.assertCan(me, now, patientId, status === 'pending' ? 'record:edit' : 'record:read', 'lab.list')
    const where = and(
      eq(labResults.patientId, patientId),
      eq(labResults.status, status),
      code ? eq(labResults.code, code) : undefined,
      scopeFilter(me, now, labResults.patientId),
    )
    const [{ total }] = await this.db.select({ total: count() }).from(labResults).where(where)
    const rows = await this.db
      .select()
      .from(labResults)
      .where(where)
      .orderBy(desc(labResults.sampledAt), desc(labResults.createdAt), desc(labResults.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action: 'lab.list',
      outcome: 'ok',
      patientId,
      detail: { count: rows.length },
    })
    return {
      data: rows.map(toLabResult),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    }
  }

  /**
   * FR-408, D23, HZ-07: a second person with `document:approve` on the patient approves a pending manual entry. A
   * missing row answers 403 like an out-of-scope one (existence never leaks); with dual control on, the person who
   * entered it is refused with 403 `SCOPE_DENIED` (the contract's code for "not allowed to approve this").
   */
  async approve(me: Me, now: Date, id: string, { version }: ApproveLabResultBody): Promise<LabResult> {
    const [row] = await this.db.select().from(labResults).where(eq(labResults.id, id))
    if (!row) {
      await this.denied(me, 'document:approve', 'lab.approve', undefined, id)
      throw outOfScope()
    }
    await this.assertCan(me, now, row.patientId, 'document:approve', 'lab.approve', id)
    if (this.env.LAB_DUAL_CONTROL && row.enteredBy === me.id) {
      await this.denied(me, 'document:approve', 'lab.approve', row.patientId, id)
      throw new ForbiddenException({
        code: 'SCOPE_DENIED',
        message: 'The person who entered a value cannot approve it',
      })
    }
    if (row.status !== 'pending') throw conflict('INVALID_TRANSITION', 'The value is not waiting for approval')
    if (row.version !== version) throw conflict('VERSION_CONFLICT', 'The value changed since it was read')
    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(labResults)
        .set({ status: 'approved', approvedBy: me.id, approvedAt: now, version: sql`${labResults.version} + 1` })
        .where(and(eq(labResults.id, id), eq(labResults.status, 'pending'), eq(labResults.version, version)))
        .returning()
      if (!updated) throw conflict('VERSION_CONFLICT', 'The value changed since it was read')
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'edit',
        action: 'lab.approve',
        outcome: 'ok',
        patientId: updated.patientId,
        targetId: id,
        detail: { fields: [updated.code] },
      })
      return toLabResult(updated)
    })
  }

  /** D23: pending manual entries across every patient in the caller's scope, oldest first (the review queue). */
  async pending(me: Me, now: Date, { page, pageSize }: Page): Promise<LabResultList> {
    const where = and(
      eq(labResults.status, 'pending'),
      eq(labResults.source, 'manual'),
      scopeFilter(me, now, labResults.patientId),
    )
    const [{ total }] = await this.db.select({ total: count() }).from(labResults).where(where)
    const rows = await this.db
      .select()
      .from(labResults)
      .where(where)
      .orderBy(asc(labResults.createdAt), asc(labResults.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action: 'lab.pendingList',
      outcome: 'ok',
      detail: { count: rows.length },
    })
    return {
      data: rows.map(toLabResult),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    }
  }

  private async assertCan(
    me: Me,
    now: Date,
    patientId: string,
    perm: Perm,
    action: string,
    targetId?: string,
  ): Promise<void> {
    const teamId = await patientTeamId(this.db, patientId)
    if (teamId && can(me, perm, { id: patientId, teamId }, now)) return
    await this.denied(me, perm, action, teamId ? patientId : undefined, targetId)
    throw outOfScope()
  }

  private denied(me: Me, perm: Perm, action: string, patientId?: string, targetId?: string): Promise<void> {
    return this.audit.record(this.db, {
      actor: actorOf(me),
      category: perm === 'record:read' ? 'view' : 'edit',
      action,
      outcome: 'denied',
      patientId,
      targetId,
    })
  }
}
