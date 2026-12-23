import { randomUUID } from 'node:crypto'
import {
  type DocumentExtraction,
  type DocumentList,
  type DocumentView,
  type documentListQuerySchema,
  type MedicalDocument,
  PRESIGNED_URL_TTL_SECONDS,
} from '@liver-care/contracts'
import { documentUploadedEvent, labExtractRequestedEvent } from '@liver-care/contracts/events'
import { can, type Me, type Perm } from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import type Redis from 'ioredis'
import type { z } from 'zod'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { FIELD_CRYPTO, type FieldCrypto } from '../../platform/crypto'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { publish } from '../../platform/outbox'
import { REDIS } from '../../platform/redis'
import { STORAGE, type Storage } from '../../platform/storage'
import { hasValidConsent, scopeFilter } from '../access'
import { patientTeamId } from '../patients'
import { EXTRACT_REQUEST_ACTION, takeExtractSlot } from './extract-limit'
import { reviewIdentity } from './identity-review'
import { documentExtractions, extractedValues, medicalDocuments } from './schema'
import { toDocument } from './uploads.service'
import { applyAiReadingWithdrawal } from './withdrawal'

const notReadable = () =>
  new HttpException(
    { code: 'INVALID_TRANSITION', message: 'Only a document not yet read, failed or rejected can be read' },
    HttpStatus.CONFLICT,
  )

type Page = z.output<typeof documentListQuerySchema>
type Extraction = DocumentExtraction

// SRS 4.1c: a staff (re-)read starts from these; `reading`/`extracted`/`approved` are refused.
const READABLE = ['none', 'failed', 'rejected']
// Values are shown only for the read the document is on; during or after a failed re-read the old ones are stale.
const SHOWN = new Set(['extracted', 'approved', 'rejected'])

/**
 * FR-1104, FR-401: reading documents needs `record:read` on the patient (SRS 6.7: view-level caregiver links too).
 * Missing and out-of-scope patients or documents both answer 403 `SCOPE_DENIED`, as uploads do, so existence never
 * leaks; scope is checked before `scanStatus`, so a 409 is only ever seen by someone allowed to read the record.
 */
@Injectable()
export class DocumentsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(STORAGE) private readonly storage: Storage,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
    @Inject(FIELD_CRYPTO) private readonly crypto: FieldCrypto,
  ) {}

  /** Newest first; scope sits in the WHERE clause too (HZ-54), so totalItems counts only readable rows. */
  async list(me: Me, now: Date, patientId: string, { page, pageSize }: Page): Promise<DocumentList> {
    await this.assertCan(me, now, patientId, 'document.list')
    const where = and(eq(medicalDocuments.patientId, patientId), scopeFilter(me, now, medicalDocuments.patientId))
    const [{ total }] = await this.db.select({ total: count() }).from(medicalDocuments).where(where)
    const rows = await this.db
      .select()
      .from(medicalDocuments)
      .where(where)
      .orderBy(desc(medicalDocuments.uploadedAt), desc(medicalDocuments.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action: 'document.list',
      outcome: 'ok',
      patientId,
      detail: { count: rows.length },
    })
    return {
      data: rows.map(toDocument),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    }
  }

  /** Presigned GET on the public endpoint, valid 60 s (SRS 6.8); the bucket stays private (HZ-61 view side). */
  async viewUrl(me: Me, now: Date, documentId: string): Promise<DocumentView> {
    const [row] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    await this.assertCan(me, now, row?.patientId, 'document.view', documentId)
    if (row?.scanStatus !== 'clean')
      throw new HttpException(
        { code: 'DOCUMENT_NOT_CLEAN', message: 'The document has not passed the virus scan' },
        HttpStatus.CONFLICT,
      )
    const url = await this.storage.presignGet(row.objectKey)
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action: 'document.view',
      outcome: 'ok',
      patientId: row.patientId,
      targetId: documentId,
    })
    return { url, expiresAt: new Date(Date.now() + PRESIGNED_URL_TTL_SECONDS * 1000).toISOString() }
  }

  /**
   * FR-1103, SRS 4.1c: staff with `document:approve` on the patient move `failed → pending`; the document goes back
   * through the scan consumer as a new `document.uploaded.v1` (same path as an upload, so retries and audit match).
   * Only `failed` qualifies: `infected` was deleted (D16), `pending`/`clean` need nothing → 409 `INVALID_TRANSITION`.
   */
  async rescan(me: Me, now: Date, documentId: string): Promise<MedicalDocument> {
    const [doc] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    await this.assertCan(me, now, doc?.patientId, 'document.rescan', documentId, 'document:approve')
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(medicalDocuments)
        .set({ scanStatus: 'pending', version: sql`${medicalDocuments.version} + 1` })
        .where(and(eq(medicalDocuments.id, documentId), eq(medicalDocuments.scanStatus, 'failed')))
        .returning()
      if (!row)
        throw new HttpException(
          { code: 'INVALID_TRANSITION', message: 'Only a failed scan can be rescanned' },
          HttpStatus.CONFLICT,
        )
      await publish(tx, documentUploadedEvent, {
        id: randomUUID(),
        type: 'document.uploaded.v1',
        version: 1,
        occurredAt: new Date().toISOString(),
        aggregateId: documentId,
        aggregateVersion: row.version,
        patientId: row.patientId,
        actor: { kind: 'staff', id: me.id },
        correlationId: randomUUID(),
        payload: { documentId },
      })
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'document',
        action: 'document.rescan',
        outcome: 'ok',
        patientId: row.patientId,
        targetId: documentId,
      })
      return toDocument(row)
    })
  }

  /**
   * FR-402/FR-407 (M3.8): staff with `document:approve` on the patient ask for a (re-)read. After AiGateGuard (503),
   * AuthGuard (401) and the role check: scope 403 `SCOPE_DENIED` → `aiReading` 403 `CONSENT_REQUIRED` → not clean 409
   * `DOCUMENT_NOT_CLEAN` → `ai` state 409 `INVALID_TRANSITION` → rate limit 429 `RATE_LIMITED`, so only accepted
   * requests use the quota. Moves `ai` to `reading` and publishes `lab.extractRequested.v1`; the M3.7 consumer reads
   * (D27) and checks consent again before the call and before saving (HZ-51).
   */
  async extract(me: Me, now: Date, documentId: string): Promise<MedicalDocument> {
    const [found] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    await this.assertCan(me, now, found?.patientId, EXTRACT_REQUEST_ACTION, documentId, 'document:approve')
    // assertCan threw for a missing document.
    const doc = found as typeof medicalDocuments.$inferSelect
    if (!(await hasValidConsent(this.db, doc.patientId, 'aiReading'))) {
      await this.audit.record(this.db, {
        actor: actorOf(me),
        category: 'document',
        action: EXTRACT_REQUEST_ACTION,
        outcome: 'denied',
        patientId: doc.patientId,
        targetId: documentId,
        reason: 'no aiReading consent',
      })
      throw new ForbiddenException({ code: 'CONSENT_REQUIRED', message: 'No valid aiReading consent' })
    }
    if (doc.scanStatus !== 'clean')
      throw new HttpException(
        { code: 'DOCUMENT_NOT_CLEAN', message: 'The document has not passed the virus scan' },
        HttpStatus.CONFLICT,
      )
    if (!READABLE.includes(doc.ai)) throw notReadable()
    const slot = await takeExtractSlot(this.redis, this.db, me.id, now.getTime(), this.env.AI_EXTRACT_RATE_PER_HOUR)
    if (!slot.ok)
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: 'Too many extraction requests',
          retryAfter: Math.max(1, Math.ceil(slot.retryAfterMs / 1000)),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    try {
      return await this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(medicalDocuments)
          .set({ ai: 'reading', version: sql`${medicalDocuments.version} + 1` })
          .where(
            and(
              eq(medicalDocuments.id, documentId),
              eq(medicalDocuments.scanStatus, 'clean'),
              inArray(medicalDocuments.ai, READABLE),
            ),
          )
          .returning()
        // Another request moved it first.
        if (!row) throw notReadable()
        await publish(tx, labExtractRequestedEvent, {
          id: randomUUID(),
          type: 'lab.extractRequested.v1',
          version: 1,
          occurredAt: new Date().toISOString(),
          aggregateId: documentId,
          aggregateVersion: row.version,
          patientId: row.patientId,
          actor: { kind: 'staff', id: me.id },
          correlationId: randomUUID(),
          payload: { documentId },
        })
        // This row is also the PostgreSQL fallback's count (D14).
        await this.audit.record(tx, {
          actor: actorOf(me),
          category: 'document',
          action: EXTRACT_REQUEST_ACTION,
          outcome: 'ok',
          patientId: row.patientId,
          targetId: documentId,
          reason: `from ${doc.ai}`,
        })
        return toDocument(row)
      })
    } catch (err) {
      // Best effort: a slot left behind only makes the limit stricter.
      await slot.release().catch(() => undefined)
      throw err
    }
  }

  /**
   * FR-402/FR-405: the read waiting for review. Staff with `document:approve` only, not every `record:read` holder:
   * unapproved AI values are not part of the record (FR-404), so caregivers never see them (HZ-06). A document without
   * a current read answers its `ai` state with no values (the contract has no 409 here); so does one whose `aiReading`
   * was withdrawn (M3.9: the unapproved values are discarded first, `ai` → `none`).
   */
  async extraction(me: Me, now: Date, documentId: string): Promise<Extraction> {
    const [found] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    await this.assertCan(me, now, found?.patientId, 'document.extractionView', documentId, 'document:approve')
    // assertCan threw for a missing document.
    let doc = found as typeof medicalDocuments.$inferSelect
    // FR-1604 (M3.9): after a withdrawal, unapproved AI values are discarded (D7) before anything is shown.
    if (
      (doc.ai === 'extracted' || doc.ai === 'reading') &&
      !(await hasValidConsent(this.db, doc.patientId, 'aiReading')) &&
      (await this.db.transaction((tx) => applyAiReadingWithdrawal(tx, this.audit, doc.patientId, now)))
    )
      [doc] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    const shown = SHOWN.has(doc.ai)
    const [read] = shown
      ? await this.db.select().from(documentExtractions).where(eq(documentExtractions.documentId, documentId))
      : []
    const values = read
      ? await this.db
          .select()
          .from(extractedValues)
          .where(eq(extractedValues.documentId, documentId))
          .orderBy(asc(extractedValues.page), asc(extractedValues.key))
      : []
    // The verdict approval will apply (HZ-18, D26), so the review screen shows it before anyone decides (M3.13).
    const identityCheck = read
      ? await reviewIdentity(this.db, this.crypto, me, now, doc.patientId, read.identity ?? null)
      : null
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: 'view',
      action: 'document.extractionView',
      outcome: 'ok',
      patientId: doc.patientId,
      targetId: documentId,
      detail: { count: values.length },
    })
    return {
      documentId,
      ai: doc.ai as Extraction['ai'],
      version: doc.version,
      values: values.map((v) => ({
        id: v.id,
        key: v.key as Extraction['values'][number]['key'],
        value: v.value,
        text: v.text,
        unit: v.unit,
        sourceText: v.sourceText,
        confidence: v.confidence,
        ref: v.ref,
        flag: v.flag as Extraction['values'][number]['flag'],
        page: v.page,
        flags: v.flags as Extraction['values'][number]['flags'],
        decision: v.decision as Extraction['values'][number]['decision'],
      })),
      findings: read?.findings ?? null,
      identity: read?.identity ?? null,
      sheetDate: read?.sheetDate ?? null,
      quality: (read?.quality ?? null) as Extraction['quality'],
      adapterVersion: read?.adapterVersion ?? null,
      identityCheck,
    }
  }

  private async assertCan(
    me: Me,
    now: Date,
    patientId: string | undefined,
    action: string,
    targetId?: string,
    perm: Perm = 'record:read',
  ): Promise<void> {
    const teamId = patientId ? await patientTeamId(this.db, patientId) : undefined
    if (patientId && teamId && can(me, perm, { id: patientId, teamId }, now)) return
    await this.audit.record(this.db, {
      actor: actorOf(me),
      category: perm === 'record:read' ? 'view' : 'document',
      action,
      outcome: 'denied',
      patientId: teamId ? patientId : undefined,
      targetId,
    })
    throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Out of scope' })
  }
}
