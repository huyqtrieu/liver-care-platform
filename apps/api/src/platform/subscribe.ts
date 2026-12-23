import type { EventEnvelope } from '@liver-care/contracts/events'
import { Logger } from '@nestjs/common'
import { type Job, UnrecoverableError } from 'bullmq'
import { and, eq } from 'drizzle-orm'
import type { z } from 'zod'
import type { Audit } from './audit'
import type { Db } from './db'
import { describeError } from './logging'
import { openWorker, type QueueBackend, type WorkerHandle } from './queue'
import { processedEvents } from './schema'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/**
 * A consumer of one event type (ADR-017 §8). Not a general bus (SL-04): a name, the event schema it accepts, and its
 * handler. `currentVersion` and `precheck` let it drop stale events and re-check consent/grants at run time (HZ-49).
 * `attempts` overrides the relay's default job attempts; the handler learns when it runs the last one, so it can
 * record a final outcome instead of throwing into the DLQ (scan `failed`, D8).
 */
export type Consumer<E extends EventEnvelope = EventEnvelope> = {
  name: string
  type: string
  schema: z.ZodType<E>
  currentVersion?: (aggregateId: string) => Promise<number | null>
  precheck?: (event: E) => Promise<boolean>
  attempts?: number
  /** Slow I/O run before, and outside, the claim transaction (an HTTP call must not hold a transaction open); its
   * result reaches `handle` as `run.prepared`. Not run once this consumer has processed the event. */
  prepare?: (event: E, run: { lastAttempt: boolean }) => Promise<unknown>
  handle: (event: E, tx: Tx, run: { lastAttempt: boolean; prepared?: unknown }) => Promise<void>
}

export const queueName = (consumer: string) => `events-${consumer}`

/**
 * Job processor: parse first (version skew → DLQ at once, no retry, HZ-50), then in one transaction claim the
 * (consumer, event) pair in processed_events — a second delivery is a no-op — and run the handler. A handler error
 * rolls the claim back so BullMQ retries. Skips are audited with actor `system` (SRS 4.1).
 */
export function processorFor<E extends EventEnvelope>(db: Db, audit: Audit, consumer: Consumer<E>) {
  return async (job: Job): Promise<void> => {
    const parsed = consumer.schema.safeParse(job.data)
    if (!parsed.success) throw new UnrecoverableError('Event does not match the consumer schema')
    const event = parsed.data
    // BullMQ counts failed attempts in attemptsMade; a bare `{ data }` (tests) is a single attempt.
    const lastAttempt = (job.attemptsMade ?? 0) + 1 >= (job.opts?.attempts ?? 1)
    let prepared: unknown
    if (consumer.prepare) {
      const done = await db
        .select({ eventId: processedEvents.eventId })
        .from(processedEvents)
        .where(and(eq(processedEvents.consumer, consumer.name), eq(processedEvents.eventId, event.id)))
      if (done.length) return
      prepared = await consumer.prepare(event, { lastAttempt })
    }
    const skipped = await db.transaction(async (tx) => {
      const claimed = await tx
        .insert(processedEvents)
        .values({ consumer: consumer.name, eventId: event.id })
        .onConflictDoNothing()
        .returning({ eventId: processedEvents.eventId })
      if (!claimed.length) return null
      const current = await consumer.currentVersion?.(event.aggregateId)
      if (current != null && event.aggregateVersion < current) return 'event.skipStale'
      if (consumer.precheck && !(await consumer.precheck(event))) return 'event.skipPrecheck'
      await consumer.handle(event, tx, { lastAttempt, prepared })
      return null
    })
    if (skipped)
      await audit.record(db, {
        actor: { kind: 'system', name: consumer.name },
        category: 'edit',
        action: skipped,
        outcome: 'denied',
        patientId: event.patientId,
        targetId: event.id,
        correlationId: event.correlationId,
      })
  }
}

/** One BullMQ worker per consumer queue, on Valkey or PostgreSQL (ADR-008). Connection errors (e.g. PostgreSQL 57P01,
 * ARCHITECTURE 10.2) are logged, never fatal. */
export function subscribe(db: Db, audit: Audit, consumers: Consumer[], backend: QueueBackend): WorkerHandle[] {
  const logger = new Logger('subscribe')
  // Names only: errors and job data can carry patient ids (NFR-077).
  return consumers.map((consumer) =>
    openWorker(backend, queueName(consumer.name), processorFor(db, audit, consumer), {
      onError: (err) => logger.error(`${consumer.name}: ${describeError(err)}`),
      onFailed: (err) => logger.warn(`${consumer.name}: job failed (${describeError(err)})`),
    }),
  )
}
