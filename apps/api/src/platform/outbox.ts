import type { EventEnvelope } from '@liver-care/contracts/events'
import { and, isNotNull, lt } from 'drizzle-orm'
import type { z } from 'zod'
import type { Db } from './db'
import { outbox, processedEvents } from './schema'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/**
 * Writes a domain event in the caller's transaction (NFR-035, ADR-012): rollback leaves no row, commit leaves exactly
 * one. The event is validated with its `defineEvent` schema first; an invalid event throws and nothing is written.
 * HZ-01 / FR-1207: no event may create a DangerAlert — alerts are created synchronously with their report.
 */
export async function publish<S extends z.ZodType<EventEnvelope>>(
  tx: Db | Tx,
  schema: S,
  event: z.input<S>,
): Promise<void> {
  const envelope = schema.parse(event)
  await tx.insert(outbox).values({ id: envelope.id, type: envelope.type, envelope })
}

/** Retention (OQ-080 — interim values from env): drops published outbox rows and processed markers past their age. */
export async function purge(db: Db, now: Date, days: { outbox: number; processedEvents: number }): Promise<void> {
  const before = (d: number) => new Date(now.getTime() - d * 86_400_000)
  await db.delete(outbox).where(and(isNotNull(outbox.publishedAt), lt(outbox.publishedAt, before(days.outbox))))
  await db.delete(processedEvents).where(lt(processedEvents.processedAt, before(days.processedEvents)))
}
