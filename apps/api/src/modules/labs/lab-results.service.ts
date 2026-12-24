import { randomUUID } from 'node:crypto'
import type {
  ApproveLabResultBody,
  LabResult,
  LabResultList,
  labResultListQuerySchema,
  ManualLabEntryBody,
  MedicalDocument,
  PendingLabResult,
  PendingLabResultList,
  pendingLabResultQuerySchema,
  ReviewDecisionBody,
} from '@liver-care/contracts'
import { labApprovedEvent } from '@liver-care/contracts/events'
import {
  dialysisAsked,
  fmt,
  LAB_PLAUSIBLE_RANGES,
  type LabKey,
  type LabPlausibleRange,
  labKeys,
  type Me,
  normalizeLabValue,
  type Perm,
} from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { invalid } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db, type Tx } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { publish } from '../../platform/outbox'
import { hasValidConsent, scopeFilter } from '../access'
import { patientCards } from '../patients'
import { reviewIdentity } from './identity-review'
import { documentExtractions, extractedValues, labResults, medicalDocuments } from './schema'
import { assertCan, auditDenied, outOfScope } from './scope'
import { toDocument } from './uploads.service'
import { applyAiReadingWithdrawal } from './withdrawal'

type Row = typeof labResults.$inferSelect
type Query = z.output<typeof labResultListQuerySchema>
type Page = z.output<typeof pendingLabResultQuerySchema>
type Ranges = Readonly<Partial<Record<LabKey, LabPlausibleRange>>>

const isLabKey = (code: string): code is LabKey => (labKeys as readonly string[]).includes(code)
const categoryOf = (perm: Perm) => (perm === 'record:read' ? 'view' : 'edit')
const conflict = (code: 'INVALID_TRANSITION' | 'VERSION_CONFLICT', message: string) =>
  new HttpException({ code, message }, HttpStatus.CONFLICT)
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
  now = clock.now(),
): { value: number; unit: LabResult['unit']; dialysis: boolean | null } {
  if (body.sampledAt > fmt.vnDay(now)) throw invalid('sampledAt', 'future', 'Ngày lấy mẫu sau hôm nay')
  if (body.sampledAt < dob) throw invalid('sampledAt', 'beforeBirth', 'Ngày lấy mẫu trước ngày sinh')
  if (!isLabKey(body.code)) throw invalid('code', 'code', 'Chỉ số không có trong danh mục')
  const n = normalizeLabValue(body.code, body.value, body.unit, ranges)
  if (!n.ok)
    throw n.reason === 'unit'
      ? invalid('unit', 'unit', 'Đơn vị không dùng được cho chỉ số này')
      : invalid('value', 'value', 'Giá trị phải lớn hơn 0')
  if (n.needsConfirmation && !body.outOfRangeConfirmed)
    throw invalid('outOfRangeConfirmed', 'outOfRange', 'Giá trị ngoài miền hợp lý: cần xác nhận lại')
  const asked = dialysisAsked(body.code, dob, body.sampledAt)
  if (asked && body.dialysis === undefined) throw invalid('dialysis', 'required', 'Chọn tình trạng lọc máu (MELD)')
  return { value: n.value, unit: n.unit, dialysis: asked ? (body.dialysis ?? null) : null }
}

type ReadValue = { id: string; key: string; value: number | null; decision: string }
type ReviewEntry = { valueId: string; code: LabKey; value: number; unit: LabResult['unit']; dialysis: boolean | null }

/**
 * FR-404/FR-409 on an AI review: every decision names an undecided value of this read, once; each approved value is
 * normalized as a manual entry (on-sheet unit picked by the reviewer, never guessed; out-of-range confirmation, D5;
 * `dialysis` for MELD-group creatinine) on the reviewer-confirmed `sampledAt`. Error paths point at the decision.
 */
export function reviewEntries(
  body: ReviewDecisionBody,
  values: readonly ReadValue[],
  dob: string,
  ranges: Ranges = LAB_PLAUSIBLE_RANGES,
): ReviewEntry[] {
  const byId = new Map(values.map((v) => [v.id, v]))
  const seen = new Set<string>()
  const entries: ReviewEntry[] = []
  body.decisions.forEach((d, i) => {
    const at = `decisions.${i}`
    const v = byId.get(d.valueId)
    if (!v || seen.has(d.valueId))
      throw invalid(`${at}.valueId`, 'valueId', 'Giá trị không thuộc lần đọc này hoặc bị lặp')
    seen.add(d.valueId)
    if (v.decision !== 'pending') throw conflict('INVALID_TRANSITION', 'The value was already decided')
    if (d.action === 'reject') return
    if (!d.unit) throw invalid(`${at}.unit`, 'required', 'Chọn đơn vị trên phiếu')
    if (v.value === null) throw invalid(`${at}.action`, 'value', 'Giá trị không phải số: chỉ có thể hủy')
    try {
      const entry = normalizeEntry(
        {
          code: v.key as ManualLabEntryBody['code'],
          value: v.value,
          unit: d.unit,
          sampledAt: body.sampledAt,
          dialysis: d.dialysis,
          outOfRangeConfirmed: d.outOfRangeConfirmed,
        },
        dob,
        ranges,
      )
      entries.push({ valueId: v.id, code: v.key as LabKey, ...entry })
    } catch (err) {
      const res =
        err instanceof HttpException ? (err.getResponse() as { details?: { path: string; code: string }[] }) : {}
      const detail = res.details?.[0]
      if (!detail) throw err
      // One sample date for the whole review, so its error is not tied to a decision.
      throw invalid(
        detail.path === 'sampledAt' ? detail.path : `${at}.${detail.path}`,
        detail.code,
        (err as HttpException).message,
      )
    }
  })
  return entries
}

/** `lab.approved.v1` (ADR-017 §4) in the transaction that approved the values. */
const publishApproved = (
  tx: Tx,
  me: Me,
  patientId: string,
  labResultIds: string[],
  documentId: string | null,
  aggregate: { id: string; version: number },
) =>
  publish(tx, labApprovedEvent, {
    id: randomUUID(),
    type: 'lab.approved.v1',
    version: 1,
    occurredAt: new Date().toISOString(),
    aggregateId: aggregate.id,
    aggregateVersion: aggregate.version,
    patientId,
    actor: { kind: 'staff', id: me.id },
    correlationId: randomUUID(),
    payload: { labResultIds, documentId },
  })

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
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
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
      if (approved) await publishApproved(tx, me, patientId, [row.id], row.documentId, row)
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
      await publishApproved(tx, me, updated.patientId, [id], updated.documentId, updated)
      return toLabResult(updated)
    })
  }

  /**
   * FR-404, FR-405, FR-409 (M3.11): per-value approve/reject of an AI read by staff with `document:approve` on the
   * patient. Order: scope 403 → `aiReading` 403 `CONSENT_REQUIRED` (M3.9) → stale `version` 409 `VERSION_CONFLICT` → not `extracted` 409 `INVALID_TRANSITION` →
   * decisions 400 → identity (only when something is approved; rejecting a wrong sheet stays possible): blocked 409
   * `IDENTITY_MISMATCH`, no override (D21, D26), tick missing 400. Approved values become `lab_results` `source: ocr`
   * in the same transaction (D2) with `lab.approved.v1`; undecided values stay pending; the document ends `approved`
   * once every value is decided, `rejected` when none was approved (SRS 4.1c).
   */
  async decide(me: Me, now: Date, documentId: string, body: ReviewDecisionBody): Promise<MedicalDocument> {
    const [doc] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    if (!doc) {
      await this.denied(me, 'document:approve', 'document.review', undefined, documentId)
      throw outOfScope()
    }
    await this.assertCan(me, now, doc.patientId, 'document:approve', 'document.review', documentId)
    // FR-1604 (M3.9): no AI value is approved after a withdrawal; the unapproved ones are discarded now (D7).
    if (!(await hasValidConsent(this.db, doc.patientId, 'aiReading'))) {
      await this.db.transaction((tx) => applyAiReadingWithdrawal(tx, this.audit, doc.patientId, now))
      await this.audit.record(this.db, {
        actor: actorOf(me),
        category: 'edit',
        action: 'document.review',
        outcome: 'denied',
        patientId: doc.patientId,
        targetId: documentId,
        reason: 'no aiReading consent',
      })
      throw new ForbiddenException({ code: 'CONSENT_REQUIRED', message: 'No valid aiReading consent' })
    }
    if (doc.version !== body.version) throw conflict('VERSION_CONFLICT', 'The document changed since it was read')
    if (doc.ai !== 'extracted') throw conflict('INVALID_TRANSITION', 'The document has no read waiting for review')
    const [read] = await this.db
      .select()
      .from(documentExtractions)
      .where(eq(documentExtractions.documentId, documentId))
    const values = await this.db.select().from(extractedValues).where(eq(extractedValues.documentId, documentId))
    const card = (await patientCards(this.db, [doc.patientId])).get(doc.patientId)
    if (!card) throw outOfScope()
    const entries = reviewEntries(body, values, card.dob)
    if (entries.length) {
      const identity = await reviewIdentity(
        this.db,
        this.crypto,
        me,
        now,
        doc.patientId,
        read?.identity ?? null,
        this.env.PATIENT_CODE_PREFIX,
      )
      if (identity.blocked) {
        await this.audit.record(this.db, {
          actor: actorOf(me),
          category: 'edit',
          action: 'document.review',
          outcome: 'denied',
          patientId: doc.patientId,
          targetId: documentId,
          reason: identity.parentOnly ? 'identity: mother name only, several records' : 'identity mismatch',
        })
        throw new HttpException(
          { code: 'IDENTITY_MISMATCH', message: 'The sheet identity does not match the record' },
          HttpStatus.CONFLICT,
        )
      }
      if (identity.needsTick && !body.identityConfirmed)
        throw invalid('identityConfirmed', 'required', 'Xác nhận danh tính trên phiếu trước khi duyệt')
    }
    return this.db.transaction(async (tx) => {
      const [moved] = await tx
        .update(medicalDocuments)
        .set({ version: sql`${medicalDocuments.version} + 1` })
        .where(
          and(
            eq(medicalDocuments.id, documentId),
            eq(medicalDocuments.version, body.version),
            eq(medicalDocuments.ai, 'extracted'),
          ),
        )
        .returning()
      if (!moved) throw conflict('VERSION_CONFLICT', 'The document changed since it was read')
      for (const [action, decision] of [
        ['approve', 'approved'],
        ['reject', 'rejected'],
      ] as const) {
        const ids = body.decisions.filter((d) => d.action === action).map((d) => d.valueId)
        if (!ids.length) continue
        const done = await tx
          .update(extractedValues)
          .set({ decision })
          .where(and(inArray(extractedValues.id, ids), eq(extractedValues.decision, 'pending')))
          .returning({ id: extractedValues.id })
        if (done.length !== ids.length) throw conflict('VERSION_CONFLICT', 'The document changed since it was read')
      }
      const rows = entries.length
        ? await tx
            .insert(labResults)
            .values(
              entries.map(({ valueId: _v, ...e }) => ({
                ...e,
                patientId: doc.patientId,
                sampledAt: body.sampledAt,
                source: 'ocr',
                documentId,
                status: 'approved',
                approvedBy: me.id,
                approvedAt: now,
              })),
            )
            .returning({ id: labResults.id })
        : []
      const left = await tx
        .select({ decision: extractedValues.decision })
        .from(extractedValues)
        .where(eq(extractedValues.documentId, documentId))
      let final = moved
      if (left.every((v) => v.decision !== 'pending')) {
        const ai = left.some((v) => v.decision === 'approved') ? 'approved' : 'rejected'
        ;[final] = await tx.update(medicalDocuments).set({ ai }).where(eq(medicalDocuments.id, documentId)).returning()
      }
      if (rows.length)
        await publishApproved(
          tx,
          me,
          doc.patientId,
          rows.map((r) => r.id),
          documentId,
          final,
        )
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'edit',
        action: 'document.review',
        outcome: 'ok',
        patientId: doc.patientId,
        targetId: documentId,
        reason: `approved ${rows.length}, rejected ${body.decisions.length - rows.length}, ai ${final.ai}`,
        detail: { fields: entries.map((e) => e.code) },
      })
      return toDocument(final)
    })
  }

  /** D23: pending manual entries across every patient in the caller's scope, oldest first (the review queue). */
  async pending(me: Me, now: Date, { page, pageSize }: Page): Promise<PendingLabResultList> {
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
    const cards = await patientCards(this.db, [...new Set(rows.map((r) => r.patientId))])
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action: 'lab.pendingList',
      outcome: 'ok',
      detail: { count: rows.length },
    })
    return {
      data: rows.map((r) => ({ ...toLabResult(r), patient: cards.get(r.patientId) as PendingLabResult['patient'] })),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    }
  }

  private assertCan(
    me: Me,
    now: Date,
    patientId: string,
    perm: Perm,
    action: string,
    targetId?: string,
  ): Promise<void> {
    return assertCan(this.db, this.audit, me, now, perm, { category: categoryOf(perm), action, patientId, targetId })
  }

  private denied(me: Me, perm: Perm, action: string, patientId?: string, targetId?: string): Promise<void> {
    return auditDenied(this.db, this.audit, me, { category: categoryOf(perm), action, patientId, targetId })
  }
}
