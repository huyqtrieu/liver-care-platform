import { and, eq, inArray, sql } from 'drizzle-orm'
import type { Audit } from '../../platform/audit'
import type { Db } from '../../platform/db'
import { hasValidConsent } from '../access'
import { documentExtractions, extractedValues, medicalDocuments } from './schema'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export const AI_WITHDRAWAL_ACTOR = 'labs.aiReadingWithdrawal'

/**
 * FR-1604, SRS 4.1d, D7 (M3.9): applies a withdrawn `aiReading` to the patient's documents inside the caller's
 * transaction. `reading` → `none` (the in-flight job then finds its read stale and drops it); `extracted` → unapproved
 * values deleted, the read removed when nothing decided is left, `ai` → `none` (đề xuất, chờ pháp chế + khoa — OQ-027).
 * No-op while consent is still valid, so the FR-1601 withdrawal endpoint and the lazy checks (review, read) share it.
 * `at` is the withdrawal time (lazy callers pass when they saw it). Returns the number of documents changed.
 */
export async function applyAiReadingWithdrawal(tx: Tx, audit: Audit, patientId: string, at: Date): Promise<number> {
  if (await hasValidConsent(tx, patientId, 'aiReading', true)) return 0
  const docs = await tx
    .select()
    .from(medicalDocuments)
    .where(and(eq(medicalDocuments.patientId, patientId), inArray(medicalDocuments.ai, ['reading', 'extracted'])))
    .for('update')
  for (const doc of docs) {
    // Approved values already in lab_results stay (no retroactive removal) — cần pháp chế xác minh (SRS 4.1d).
    let dropped = 0
    if (doc.ai === 'extracted') {
      dropped = (
        await tx
          .delete(extractedValues)
          .where(and(eq(extractedValues.documentId, doc.id), eq(extractedValues.decision, 'pending')))
          .returning({ id: extractedValues.id })
      ).length
      const [kept] = await tx
        .select({ id: extractedValues.id })
        .from(extractedValues)
        .where(eq(extractedValues.documentId, doc.id))
        .limit(1)
      if (!kept) await tx.delete(documentExtractions).where(eq(documentExtractions.documentId, doc.id))
    }
    await tx
      .update(medicalDocuments)
      .set({ ai: 'none', version: sql`${medicalDocuments.version} + 1` })
      .where(eq(medicalDocuments.id, doc.id))
    // Counts only, never values (NFR-077).
    await audit.record(tx, {
      actor: { kind: 'system', name: AI_WITHDRAWAL_ACTOR },
      category: 'document',
      action: 'document.aiWithdrawal',
      outcome: 'ok',
      patientId,
      targetId: doc.id,
      reason: `aiReading withdrawn at ${at.toISOString()}: ai ${doc.ai} -> none, ${dropped} unapproved values discarded`,
      detail: { count: dropped },
    })
  }
  return docs.length
}
