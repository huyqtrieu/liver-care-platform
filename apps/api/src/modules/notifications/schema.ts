import { sql } from 'drizzle-orm'
import { check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { patientUsers, staffUsers } from '../identity/schema'
import { patients } from '../patients/schema'

// SRS 5.2 `notifications` (M5-L15, D-26, ADR-017 §7). Rows say that something happened, never what: no clinical value.
const at = () => timestamp({ withTimezone: true })

/** One per source event and recipient. Its id is random and the only one that leaves the server (FR-1204, D-29). */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text().notNull(),
    // What it is about: `raised:<alertId>`, `step:<escalationId>` or `event:<eventId>`. Repeated delivery adds nothing.
    source: text().notNull(),
    staffId: uuid().references(() => staffUsers.id),
    userId: uuid().references(() => patientUsers.id),
    patientId: uuid()
      .notNull()
      .references(() => patients.id),
    // The alert, report, appointment or document; opened through its own API, which checks access again.
    targetId: uuid().notNull(),
    // Chain level for alerts.
    level: integer(),
    createdAt: at().notNull().defaultNow(),
    readAt: at(),
  },
  (t) => [
    check('notifications_recipient_check', sql`(${t.staffId} is null) <> (${t.userId} is null)`),
    check(
      'notifications_kind_check',
      sql`${t.kind} in ('dangerAlert', 'reportSeen', 'appointmentChanged', 'resultsReady', 'documentRejected')`,
    ),
    check('notifications_level_check', sql`(${t.kind} = 'dangerAlert') = (${t.level} is not null)`),
    uniqueIndex('notifications_source_staff_unique').on(t.source, t.staffId).where(sql`${t.staffId} is not null`),
    uniqueIndex('notifications_source_user_unique').on(t.source, t.userId).where(sql`${t.userId} is not null`),
    index('notifications_user_created_idx').on(t.userId, t.createdAt).where(sql`${t.userId} is not null`),
  ],
)

/** One per notification and channel; the worker sends the `pending` ones that are due. */
export const notificationDeliveries = pgTable(
  'notification_deliveries',
  {
    id: uuid().primaryKey().defaultRandom(),
    notificationId: uuid()
      .notNull()
      .references(() => notifications.id),
    channel: text().notNull(),
    // `accepted` = the provider took it; `delivered` = its receipt says so; neither means the person saw it.
    status: text().notNull().default('pending'),
    attempts: integer().notNull().default(0),
    // Next try, or the end of the lease of the worker that is sending it now.
    dueAt: at().notNull().defaultNow(),
    // Short machine code of the last failure; never a provider message, which may quote the token or number.
    error: text(),
    // Provider ticket ids waiting for their receipt.
    tickets: jsonb().$type<string[]>(),
    finishedAt: at(),
  },
  (t) => [
    uniqueIndex('notification_deliveries_channel_unique').on(t.notificationId, t.channel),
    index('notification_deliveries_due_idx').on(t.dueAt).where(sql`${t.status} in ('pending', 'accepted')`),
    check('notification_deliveries_channel_check', sql`${t.channel} in ('push', 'sms')`),
    check(
      'notification_deliveries_status_check',
      sql`${t.status} in ('pending', 'accepted', 'delivered', 'failed', 'unreachable', 'dropped')`,
    ),
  ],
)

export type NotificationKind = 'dangerAlert' | 'reportSeen' | 'appointmentChanged' | 'resultsReady' | 'documentRejected'
