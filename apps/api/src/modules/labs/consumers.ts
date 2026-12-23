import { randomUUID } from 'node:crypto'
import { documentScannedEvent, documentUploadedEvent } from '@liver-care/contracts/events'
import { eq, sql } from 'drizzle-orm'
import type { Audit } from '../../platform/audit'
import type { ScanResult, VirusScanner } from '../../platform/clamd'
import { publish } from '../../platform/outbox'
import type { Storage } from '../../platform/storage'
import type { Consumer } from '../../platform/subscribe'
import { medicalDocuments } from './schema'

export type ScanDeps = { audit: Audit; storage: Storage; scanner: VirusScanner; scanRetries: number }

const NAME = 'labs.scanDocument'

/**
 * FR-1103 (M3.5b): streams a pending document to clamd and writes `clean` / `infected` / `failed` with
 * `document.scanned.v1` and its audit in the same transaction. A scan error is thrown back to BullMQ while retries
 * remain (D8, `CLAMAV_SCAN_RETRIES`); the last attempt records `failed` instead. Infected: the object is deleted, the
 * row stays with `ai: none` (D16). The document row is locked for the scan, so a rescan cannot race it. Never creates
 * a DangerAlert (HZ-01).
 */
export function scanDocument({ audit, storage, scanner, scanRetries }: ScanDeps): Consumer {
  return {
    name: NAME,
    type: 'document.uploaded.v1',
    schema: documentUploadedEvent,
    attempts: scanRetries + 1,
    async handle(event, tx, { lastAttempt }) {
      const { documentId } = documentUploadedEvent.parse(event).payload
      const [doc] = await tx.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId)).for('update')
      // Only `pending` is scanned: a stale event (scan already decided, or a newer rescan) is a no-op.
      if (doc?.scanStatus !== 'pending') return
      let result: ScanResult | { status: 'failed' }
      try {
        result = await scanner.scan(await storage.stream(doc.objectKey))
      } catch (err) {
        if (!lastAttempt) throw err
        result = { status: 'failed' }
      }
      const [row] = await tx
        .update(medicalDocuments)
        .set({ scanStatus: result.status, version: sql`${medicalDocuments.version} + 1` })
        .where(eq(medicalDocuments.id, documentId))
        .returning({ version: medicalDocuments.version })
      await publish(tx, documentScannedEvent, {
        id: randomUUID(),
        type: 'document.scanned.v1',
        version: 1,
        occurredAt: new Date().toISOString(),
        aggregateId: documentId,
        aggregateVersion: row.version,
        patientId: doc.patientId,
        actor: { kind: 'system' },
        correlationId: event.correlationId,
        payload: { documentId, scanStatus: result.status },
      })
      await audit.record(tx, {
        actor: { kind: 'system', name: NAME },
        category: 'document',
        action: 'document.scan',
        outcome: 'ok',
        patientId: doc.patientId,
        targetId: documentId,
        // Status and clamd's signature name only, never file content.
        reason: result.status === 'infected' ? `infected: ${result.signature}`.slice(0, 500) : result.status,
        correlationId: event.correlationId,
      })
      // Last, so a failed delete rolls the status back and the retry deletes again (D16).
      if (result.status === 'infected') await storage.remove(doc.objectKey)
    },
  }
}
