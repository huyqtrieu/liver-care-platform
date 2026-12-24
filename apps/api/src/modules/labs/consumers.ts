import { randomUUID } from 'node:crypto'
import { type ExtractedLab, type ExtractionResult, extractionResultSchema } from '@liver-care/contracts'
import {
  documentScannedEvent,
  documentUploadedEvent,
  type EventEnvelope,
  labExtractedEvent,
  labExtractRequestedEvent,
} from '@liver-care/contracts/events'
import { and, eq, lt, sql } from 'drizzle-orm'
import type { z } from 'zod'
import type { Audit } from '../../platform/audit'
import type { ScanResult, VirusScanner } from '../../platform/clamd'
import type { Db, Tx } from '../../platform/db'
import type { Env } from '../../platform/env'
import { publish } from '../../platform/outbox'
import type { Storage } from '../../platform/storage'
import type { Consumer } from '../../platform/subscribe'
import { hasValidConsent } from '../access'
import { documentExtractions, extractedValues, medicalDocuments } from './schema'

export type ScanDeps = { audit: Audit; storage: Storage; scanner: VirusScanner; scanRetries: number }

const NAME = 'labs.scanDocument'

/**
 * FR-1103 (M3.5b): streams a pending document to clamd and writes `clean` / `infected` / `failed` with
 * `document.scanned.v1` and its audit in the same transaction. A scan error is thrown back to the queue while retries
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

export type ExtractDeps = {
  db: Db
  audit: Audit
  storage: Storage
  env: Pick<
    Env,
    'AI_EXTRACTOR_URL' | 'AI_EXTRACTOR_TOKEN' | 'AI_EXTRACT_TIMEOUT_MS' | 'AI_EXTRACT_RETRIES' | 'AI_FLAG_SCORE_INPUTS'
  >
}
type Doc = typeof medicalDocuments.$inferSelect
type Prepared =
  { outcome: 'skip' } | { outcome: 'withdrawn' } | { outcome: 'failed' } | { outcome: 'read'; result: ExtractionResult }

const EXTRACT = 'labs.extractDocument'
// FR-405: below this confidence a value is flagged for checking against the sheet.
const LOW_CONFIDENCE = 0.8
// PELD/MELD inputs, as packages/core scoreAt() reads them (D6).
const SCORE_INPUTS: ReadonlySet<string> = new Set(['bilirubin', 'albumin', 'inr', 'creatinine', 'sodium'])
// `none` after a clean scan, `failed`/`rejected` on a staff re-read (M3.8), `reading` when a retry resumes its job.
const STARTS: ReadonlySet<string> = new Set(['none', 'failed', 'rejected', 'reading'])

const flagsOf = (lab: ExtractedLab, scoreInputs: boolean) => [
  ...(lab.confidence < LOW_CONFIDENCE ? ['lowConfidence'] : []),
  ...(scoreInputs && SCORE_INPUTS.has(lab.key) ? ['scoreInput'] : []),
]

const setAi = async (tx: Tx, id: string, ai: string) =>
  (
    await tx
      .update(medicalDocuments)
      .set({
        ai,
        version: sql`${medicalDocuments.version} + 1`,
        ...(ai === 'reading' && { aiStartedAt: new Date() }),
      })
      .where(eq(medicalDocuments.id, id))
      .returning({ version: medicalDocuments.version })
  )[0].version

const STUCK = 'labs.failStuckReads'
const STUCK_MS = 3_600_000

/**
 * HZ-62 (AF-07): a document whose job died stays in `reading`; after 1 h it becomes `failed`, so staff can ask for a
 * new read or enter the values. Rows locked by a job or by another worker's sweep wait for the next one.
 */
export async function failStuckReads(db: Db, audit: Audit, now: Date): Promise<number> {
  return db.transaction(async (tx) => {
    // No start time: written by the previous release while this one was being deployed.
    const startedAt = sql`coalesce(${medicalDocuments.aiStartedAt}, ${medicalDocuments.uploadedAt})`
    const docs = await tx
      .select({ id: medicalDocuments.id, patientId: medicalDocuments.patientId })
      .from(medicalDocuments)
      .where(and(eq(medicalDocuments.ai, 'reading'), lt(startedAt, new Date(now.getTime() - STUCK_MS))))
      .for('update', { skipLocked: true })
    for (const doc of docs) {
      await setAi(tx, doc.id, 'failed')
      await audit.record(tx, {
        actor: { kind: 'system', name: STUCK },
        category: 'document',
        action: 'document.extract',
        outcome: 'ok',
        patientId: doc.patientId,
        targetId: doc.id,
        reason: 'reading for over 1 h: failed',
      })
    }
    return docs.length
  })
}

/**
 * FR-402/FR-403 (M3.7, D27): one handler for `document.scanned.v1` (clean only) and `lab.extractRequested.v1`,
 * registered once per event type. `prepare` (no transaction held over the HTTP call) moves the document to
 * `ai: reading` under the service identity, checks `aiReading` again right before the bytes go to ai-extractor
 * (HZ-51) and reads; `handle` re-checks state and consent inside its short transaction, then stores the result as
 * `extracted` with review flags and publishes `lab.extracted.v1`. Errors retry (D8, `AI_EXTRACT_RETRIES`), the last
 * attempt records `ai: failed`. Writes nothing to `lab_results` (FR-404) and never creates a DangerAlert (HZ-01).
 * AI off (`AI_EXTRACTOR_URL` unset) = no consumer: documents stay `ai: none`, manual entry works (FR-406).
 */
export function extractDocument({ db, audit, storage, env }: ExtractDeps): Consumer[] {
  const base = env.AI_EXTRACTOR_URL
  if (!base) return []
  const record = (tx: Tx, doc: Doc, outcome: 'ok' | 'denied', reason: string, correlationId: string) =>
    audit.record(tx, {
      actor: { kind: 'system', name: EXTRACT },
      category: 'document',
      action: 'document.extract',
      outcome,
      patientId: doc.patientId,
      targetId: doc.id,
      reason,
      correlationId,
    })

  /** Short transaction: eligible + consented → `ai: reading`. No consent → no job; `ai` stays (or returns to) `none`. */
  const start = (event: EventEnvelope, documentId: string) =>
    db.transaction(async (tx): Promise<Doc | null> => {
      const [doc] = await tx.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId)).for('update')
      if (doc?.scanStatus !== 'clean' || !STARTS.has(doc.ai)) return null
      // A late job of a read already given up on (`failed` came after its event): only a new request reads again.
      if (doc.ai === 'failed' && event.aggregateVersion < doc.version) return null
      if (!(await hasValidConsent(tx, doc.patientId, 'aiReading'))) {
        if (doc.ai === 'reading') await setAi(tx, documentId, 'none')
        await record(tx, doc, 'denied', 'no aiReading consent: no job', event.correlationId)
        return null
      }
      if (doc.ai === 'reading') return doc
      await setAi(tx, documentId, 'reading')
      await record(tx, doc, 'ok', 'reading', event.correlationId)
      return doc
    })

  const read = async (doc: Doc, lastAttempt: boolean): Promise<Prepared> => {
    try {
      const body = Buffer.concat(await (await storage.stream(doc.objectKey)).toArray())
      // HZ-51, first check: right before the bytes leave for ai-extractor.
      if (!(await hasValidConsent(db, doc.patientId, 'aiReading'))) return { outcome: 'withdrawn' }
      const res = await fetch(new URL(`/extract?kind=${encodeURIComponent(doc.kind)}`, base), {
        method: 'POST',
        headers: { authorization: `Bearer ${env.AI_EXTRACTOR_TOKEN}`, 'content-type': doc.mime },
        body,
        signal: AbortSignal.timeout(env.AI_EXTRACT_TIMEOUT_MS),
      })
      if (!res.ok) throw new Error(`ai-extractor: HTTP ${res.status}`)
      return { outcome: 'read', result: extractionResultSchema.parse(await res.json()) }
    } catch (err) {
      if (!lastAttempt) throw err
      return { outcome: 'failed' }
    }
  }

  const save = async (tx: Tx, event: EventEnvelope, documentId: string, prepared: Prepared) => {
    if (prepared.outcome === 'skip') return
    const [doc] = await tx.select().from(medicalDocuments).where(eq(medicalDocuments.id, documentId)).for('update')
    // Another job or a withdrawal (M3.9) moved the document on: this read is stale.
    if (doc?.ai !== 'reading') return
    if (prepared.outcome === 'failed') {
      await setAi(tx, documentId, 'failed')
      return record(tx, doc, 'ok', 'failed', event.correlationId)
    }
    // HZ-51, second check: inside the saving transaction, so a withdrawal during the call discards the result. The
    // consent rows stay locked FOR SHARE until commit (M3.9): a withdrawal committing after this check waits for the
    // save, then applyAiReadingWithdrawal finds `extracted` and discards it.
    if (prepared.outcome === 'withdrawn' || !(await hasValidConsent(tx, doc.patientId, 'aiReading', true))) {
      await setAi(tx, documentId, 'none')
      return record(tx, doc, 'denied', 'aiReading withdrawn: result discarded', event.correlationId)
    }
    const { result } = prepared
    // A re-read (D27) replaces the previous result; its values cascade.
    await tx.delete(documentExtractions).where(eq(documentExtractions.documentId, documentId))
    await tx.insert(documentExtractions).values({
      documentId,
      findings: result.findings,
      identity: result.identity,
      sheetDate: result.sheetDate,
      quality: result.quality,
      adapterVersion: result.adapterVersion,
    })
    if (result.labs.length)
      await tx
        .insert(extractedValues)
        .values(result.labs.map((lab) => ({ ...lab, documentId, flags: flagsOf(lab, env.AI_FLAG_SCORE_INPUTS) })))
    const version = await setAi(tx, documentId, 'extracted')
    await publish(tx, labExtractedEvent, {
      id: randomUUID(),
      type: 'lab.extracted.v1',
      version: 1,
      occurredAt: new Date().toISOString(),
      aggregateId: documentId,
      aggregateVersion: version,
      patientId: doc.patientId,
      actor: { kind: 'system' },
      correlationId: event.correlationId,
      payload: { documentId },
    })
    // Counts only, never values (NFR-077).
    await record(tx, doc, 'ok', `extracted: ${result.labs.length} values`, event.correlationId)
  }

  const consumer = <E extends EventEnvelope & { payload: { documentId: string } }>(
    type: string,
    schema: z.ZodType<E>,
    wanted: (event: E) => boolean,
  ): Consumer => ({
    name: `${EXTRACT}.${type.split('.')[1]}`,
    type,
    schema,
    attempts: env.AI_EXTRACT_RETRIES + 1,
    async prepare(event, { lastAttempt }): Promise<Prepared> {
      const parsed = schema.parse(event)
      const doc = wanted(parsed) ? await start(event, parsed.payload.documentId) : null
      return doc ? read(doc, lastAttempt) : { outcome: 'skip' }
    },
    async handle(event, tx, { prepared }) {
      // Our own prepare() made it.
      await save(tx, event, schema.parse(event).payload.documentId, prepared as Prepared)
    },
  })

  return [
    consumer('document.scanned.v1', documentScannedEvent, (e) => e.payload.scanStatus === 'clean'),
    consumer('lab.extractRequested.v1', labExtractRequestedEvent, () => true),
  ]
}
