import { randomUUID } from 'node:crypto'
import {
  type DocKind,
  idempotencyHeaderSchema,
  type MedicalDocument,
  PRESIGNED_URL_TTL_SECONDS,
  type UploadMime,
  type UploadUrlBody,
  type UploadUrlResponse,
} from '@liver-care/contracts'
import { documentUploadedEvent } from '@liver-care/contracts/events'
import { type Me } from '@liver-care/core'
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import type Redis from 'ioredis'
import { invalid } from '../../common/errors'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { describeError } from '../../platform/logging'
import { publish } from '../../platform/outbox'
import { REDIS } from '../../platform/redis'
import { STORAGE, type Storage } from '../../platform/storage'
import { MAGIC_BYTES, matchesMime } from './magic'
import { medicalDocuments } from './schema'
import { assertCan, auditDenied, outOfScope } from './scope'

type Row = typeof medicalDocuments.$inferSelect
/** What `upload-url` bound to a documentId; `complete` trusts only this (HZ-61). */
type Pending = { patientId: string; kind: DocKind; mime: UploadMime; key: string; uploaderId: string }

// shortcut: fixed 1 h for a slow mobile upload to finish after the 60 s URL; make it env config if ops ask.
const PENDING_TTL_SECONDS = 3600
const UPLOAD = { category: 'document', action: 'document.upload' } as const
const pendingKey = (documentId: string) => `labs:upload:${documentId}`

export const toDocument = (r: Row): MedicalDocument => ({
  id: r.id,
  patientId: r.patientId,
  kind: r.kind as MedicalDocument['kind'],
  mime: r.mime as MedicalDocument['mime'],
  size: r.size,
  uploadedAt: r.uploadedAt.toISOString(),
  uploadedBy: r.uploadedBy as MedicalDocument['uploadedBy'],
  scanStatus: r.scanStatus as MedicalDocument['scanStatus'],
  ai: r.ai as MedicalDocument['ai'],
  version: r.version,
})

/**
 * FR-1102 three-step upload: `upload-url` signs a POST for a server-made key and parks the binding in Valkey with a
 * TTL; the client posts straight to storage; `complete` copies the object to a key the form cannot write to, checks
 * that copy and creates the document (AF-03). Scope is checked at both steps with `can(document:upload)` (view-only
 * caregiver links cannot upload). No `aiReading` check here: consent gates only the AI step (FR-1102).
 */
@Injectable()
export class UploadsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  private readonly log = new Logger(UploadsService.name)

  async uploadUrl(me: Me, now: Date, { patientId, kind, mime }: UploadUrlBody): Promise<UploadUrlResponse> {
    await this.assertCanUpload(me, now, patientId)
    const documentId = randomUUID()
    const key = `uploads/${patientId}/${documentId}`
    const { url, fields } = await this.storage.presignPost(key, mime)
    const pending: Pending = { patientId, kind, mime, key, uploaderId: me.id }
    await this.redis.set(pendingKey(documentId), JSON.stringify(pending), 'EX', PENDING_TTL_SECONDS)
    return {
      documentId,
      uploadUrl: url,
      fields,
      expiresAt: new Date(Date.now() + PRESIGNED_URL_TTL_SECONDS * 1000).toISOString(),
    }
  }

  async complete(me: Me, now: Date, documentId: string, idempotencyKey: string | undefined): Promise<MedicalDocument> {
    const header = idempotencyHeaderSchema.safeParse({ 'idempotency-key': idempotencyKey })
    if (!header.success) throw invalid('Idempotency-Key', 'required', 'Idempotency-Key must be a UUID')
    const key = header.data['idempotency-key']
    // Replay (NFR-032): the document exists already, so answer with it once the caller is still allowed.
    const [done] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
    if (done) {
      await this.assertOwnUpload(me, now, done.patientId, done.uploaderId)
      return toDocument(done)
    }
    const raw = await this.redis.get(pendingKey(documentId))
    if (!raw) throw new NotFoundException({ code: 'NOT_FOUND', message: 'No pending upload for this id' })
    const p = JSON.parse(raw) as Pending
    await this.assertOwnUpload(me, now, p.patientId, p.uploaderId)

    // The upload form outlives `complete`, so only a copy it cannot write to is checked and stored (AF-03).
    const objectKey = `documents/${p.patientId}/${documentId}/${randomUUID()}`
    let keepCopy = false
    try {
      const object = (await this.storage.copy(p.key, objectKey)) ? await this.storage.head(objectKey) : null
      if (!object) {
        // A parallel `complete` may have stored the document and removed the upload since the check above.
        const [stored] = await this.db.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId))
        if (stored) return toDocument(stored)
        throw invalid('file', 'missing', 'The file was not uploaded')
      }
      if (!matchesMime(p.mime, await this.storage.readHead(objectKey, MAGIC_BYTES))) {
        // D9: a file that is not what it claims never stays in the bucket; the client starts over.
        await this.storage.remove(p.key)
        await this.redis.del(pendingKey(documentId))
        throw invalid('file', 'typeMismatch', 'File content does not match its type')
      }

      const row = await this.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(medicalDocuments)
          .values({
            id: documentId,
            patientId: p.patientId,
            kind: p.kind,
            mime: p.mime,
            size: object.size,
            objectKey,
            uploadedBy: me.kind === 'patient' ? 'caregiver' : 'staff',
            uploaderId: me.id,
            idempotencyKey: key,
          })
          .onConflictDoNothing({ target: medicalDocuments.id })
          .returning()
        // A concurrent replay won the insert: answer with its row and publish nothing more.
        if (!created) return (await tx.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId)))[0]
        await publish(tx, documentUploadedEvent, {
          id: randomUUID(),
          type: 'document.uploaded.v1',
          version: 1,
          occurredAt: created.uploadedAt.toISOString(),
          aggregateId: documentId,
          aggregateVersion: created.version,
          patientId: p.patientId,
          actor: { kind: actorOf(me).kind, id: me.id },
          correlationId: key,
          payload: { documentId },
        })
        await this.audit.record(tx, {
          actor: actorOf(me),
          category: 'document',
          action: 'document.upload',
          outcome: 'ok',
          patientId: p.patientId,
          targetId: documentId,
        })
        // Set before COMMIT: if its answer is lost the row may exist, and its object must never be deleted.
        keepCopy = true
        return created
      })
      await this.redis.del(pendingKey(documentId))
      await this.discard(p.key, documentId)
      return toDocument(row)
    } finally {
      if (!keepCopy) await this.discard(objectKey, documentId)
    }
  }

  /** Deletes an object no row points to. A failure is only logged: it must not replace the caller's answer. */
  private async discard(key: string, documentId: string): Promise<void> {
    await this.storage
      .remove(key)
      .catch((err: unknown) => this.log.warn(`Object left behind for document ${documentId}: ${describeError(err)}`))
  }

  /** Only the account that asked for the URL completes it, and only while it may still upload for the patient. */
  private async assertOwnUpload(me: Me, now: Date, patientId: string, uploaderId: string): Promise<void> {
    if (uploaderId === me.id) return this.assertCanUpload(me, now, patientId)
    await auditDenied(this.db, this.audit, me, { ...UPLOAD, patientId })
    throw outOfScope()
  }

  /** Missing and out-of-scope patients both answer 403, so a record's existence never leaks. */
  private assertCanUpload(me: Me, now: Date, patientId: string): Promise<void> {
    return assertCan(this.db, this.audit, me, now, 'document:upload', { ...UPLOAD, patientId })
  }
}
