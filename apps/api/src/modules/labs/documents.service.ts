import { randomUUID } from 'node:crypto'
import {
  type DocumentList,
  type DocumentView,
  type documentListQuerySchema,
  type MedicalDocument,
  PRESIGNED_URL_TTL_SECONDS,
} from '@liver-care/contracts'
import { documentUploadedEvent } from '@liver-care/contracts/events'
import { can, type Me, type Perm } from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, count, desc, eq, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { publish } from '../../platform/outbox'
import { STORAGE, type Storage } from '../../platform/storage'
import { scopeFilter } from '../access'
import { patientTeamId } from '../patients'
import { medicalDocuments } from './schema'
import { toDocument } from './uploads.service'

type Page = z.output<typeof documentListQuerySchema>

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
