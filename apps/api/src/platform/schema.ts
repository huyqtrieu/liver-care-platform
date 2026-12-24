import { sql } from 'drizzle-orm'
import { index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'

// Platform tables (ADR-017 §7): shared infrastructure, not owned by a business module. Same role grants as clinical
// tables; rows carry patientId + event type, i.e. health-related personal data (ARCHITECTURE 7.4, OQ-080).

/** Transactional outbox (NFR-035, ADR-012): written in the business transaction, published by the relay (M1-L12). */
export const outbox = pgTable(
  'outbox',
  {
    // = envelope.id
    id: uuid().primaryKey(),
    type: text().notNull(),
    // Full envelope, re-validated by the relay before enqueue; never logged.
    envelope: jsonb().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // Set only after the enqueue succeeded (ADR-017 §8).
    publishedAt: timestamp({ withTimezone: true }),
    // A row the relay cannot publish (corrupt or off-schema) is set aside so later rows still flow (HZ-50).
    quarantinedAt: timestamp({ withTimezone: true }),
    quarantineReason: text(),
  },
  // The relay scans only pending rows, oldest first.
  (t) => [
    index('outbox_pending_idx').on(t.createdAt).where(sql`${t.publishedAt} is null and ${t.quarantinedAt} is null`),
  ],
)

/** Idempotency source for consumers: one row per (consumer, event) handled (ADR-017 §8). */
export const processedEvents = pgTable(
  'processed_events',
  {
    consumer: text().notNull(),
    eventId: uuid().notNull(),
    processedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.consumer, t.eventId] })],
)

/** When each worker loop last finished a pass (M5-L11, D-30, HZ-52): a dead worker cannot report itself. */
export const workerHeartbeats = pgTable('worker_heartbeats', {
  name: text().primaryKey(),
  at: timestamp({ withTimezone: true }).notNull(),
  // `queues` only: failed jobs over all consumer queues (the DLQ), so the check needs no Valkey.
  failedJobs: integer(),
})
