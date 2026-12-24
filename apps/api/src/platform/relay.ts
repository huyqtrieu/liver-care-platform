import { eventEnvelopeSchema } from '@liver-care/contracts/events'
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { type Db, releaseWhenIdle } from './db'
import { outbox } from './schema'

/** What the relay needs from a queue (a BullMQ Queue fits). */
export type JobSink = {
  add(name: string, data: unknown, opts: { jobId: string } & Record<string, unknown>): Promise<unknown>
}
/** Who receives an event type: one queue per consumer (ADR-017 §8). */
export type Routes = (type: string) => { consumer: string; sink: JobSink; attempts?: number }[]

// BullMQ rejects ':' in custom job ids.
export const jobId = (consumer: string, eventId: string) => `${consumer}__${eventId}`
/** Retries with backoff; failed jobs stay as the DLQ (removed by retention, M1-L13). */
export const JOB_OPTIONS = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 1000 },
  removeOnComplete: true,
  removeOnFail: false,
} as const

export type RelayResult = { published: number; quarantined: number; stoppedOnError: boolean }

/**
 * One relay pass (NFR-035, ADR-012, ADR-017 §8). Claims pending rows oldest first with FOR UPDATE SKIP LOCKED, so
 * parallel relays never take the same row; enqueues one job per subscribed consumer, then sets publishedAt — only
 * after every enqueue for that row succeeded. A row whose envelope is broken is quarantined and the pass goes on
 * (HZ-50). An enqueue error stops the pass; that row stays pending for the next pass (jobId keeps retries cheap).
 */
export async function relayOnce(db: Db, routes: Routes, batch = 100, idleMs?: number): Promise<RelayResult> {
  return db.transaction(async (tx) => {
    await releaseWhenIdle(tx, idleMs)
    const rows = await tx
      .select({ id: outbox.id, type: outbox.type, envelope: outbox.envelope })
      .from(outbox)
      .where(and(isNull(outbox.publishedAt), isNull(outbox.quarantinedAt)))
      .orderBy(asc(outbox.createdAt))
      .limit(batch)
      .for('update', { skipLocked: true })

    const result: RelayResult = { published: 0, quarantined: 0, stoppedOnError: false }
    for (const row of rows) {
      const parsed = eventEnvelopeSchema.safeParse(row.envelope)
      const reason = !parsed.success
        ? 'invalid_envelope'
        : parsed.data.id !== row.id || parsed.data.type !== row.type
          ? 'row_mismatch'
          : null
      if (reason || !parsed.success) {
        await tx
          .update(outbox)
          .set({ quarantinedAt: sql`now()`, quarantineReason: reason })
          .where(eq(outbox.id, row.id))
        result.quarantined++
        continue
      }
      try {
        for (const { consumer, sink, attempts } of routes(row.type))
          await sink.add(row.type, parsed.data, {
            jobId: jobId(consumer, row.id),
            ...JOB_OPTIONS,
            attempts: attempts ?? JOB_OPTIONS.attempts,
          })
      } catch {
        result.stoppedOnError = true
        break
      }
      await tx.update(outbox).set({ publishedAt: sql`now()` }).where(eq(outbox.id, row.id))
      result.published++
    }
    return result
  })
}
