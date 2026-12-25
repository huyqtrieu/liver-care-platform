import type { NotificationKind } from '@liver-care/core'
import type { Db, Tx } from '../../platform/db'
import { notificationDeliveries, notifications } from './schema'

export type Notice = {
  kind: NotificationKind
  source: string
  patientId: string
  targetId: string
  level?: number
  to: { staff: string[] } | { users: string[] }
  channel?: 'push' | 'sms'
}

/** Writes the notifications of one event and one delivery each, push unless told otherwise; a recipient who already has it is left alone. */
export async function createNotices(tx: Db | Tx, { to, channel = 'push', ...notice }: Notice): Promise<number> {
  const people = 'staff' in to ? to.staff.map((staffId) => ({ staffId })) : to.users.map((userId) => ({ userId }))
  if (!people.length) return 0
  const created = await tx
    .insert(notifications)
    .values(people.map((person) => ({ ...notice, ...person })))
    .onConflictDoNothing()
    .returning({ id: notifications.id })
  if (created.length)
    await tx.insert(notificationDeliveries).values(created.map(({ id }) => ({ notificationId: id, channel })))
  return created.length
}
