import { planReminders, reminderText } from '@liver-care/core'
import * as Notifications from 'expo-notifications'
import { useCallback, useState } from 'react'
import { patientAppointments } from './api/appointments'
import { ApiError } from './api/client'
import { myRecords } from './api/records'
import { askPermission, CHANNEL, channels, HERE, type Permission, permission } from './notify'
import { registerPush } from './push'
import { useOnReturn } from './useOnReturn'

/** Appointment reminders set on the phone, so they fire without a network (M5-L13, FR-1203). Expo web has none. */
// Every clear or newer sync outdates the ones before it: a slow answer must not set reminders after a sign-out.
let current = 0

const waiting = async () => (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier)

/** A record that answers "not yours" has no visits for us; any other failure keeps what the phone has. */
const visitsOf = (patientId: string) =>
  // From now on: a long history must not push the coming visits off the page.
  patientAppointments(patientId, { kind: 'background', from: new Date().toISOString() }).then(
    (r) => r.data,
    (e: unknown) => {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return []
      throw e
    },
  )

/** Brings the phone's reminders in line with the server; offline, or without permission, it changes nothing. */
export async function syncReminders(): Promise<void> {
  if ((await permission()) !== 'granted') return
  const mine = ++current
  try {
    const records = (await myRecords('background')).data
    const appointments = (await Promise.all(records.map((r) => visitsOf(r.patientId)))).flat()
    const { add, cancel } = planReminders({ appointments, scheduled: await waiting(), now: Date.now() })
    await channels()
    for (const id of cancel) if (mine === current) await Notifications.cancelScheduledNotificationAsync(id)
    for (const { id, at } of add) {
      if (mine !== current) return
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { ...reminderText },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL.appointments },
      })
      // Signed out while the phone was setting this one.
      if (mine !== current) await Notifications.cancelScheduledNotificationAsync(id)
    }
  } catch {
    // Tried again the next time the app comes to the front.
  }
}

/** Sign-out, another account, a session that ended: nothing of this account stays on the phone. */
export async function clearReminders(): Promise<void> {
  if (!HERE) return
  current++
  try {
    const { cancel } = planReminders({ appointments: [], scheduled: await waiting(), now: Date.now() })
    for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id)
  } catch {
    // The next sync, by whoever signs in, drops them.
  }
}

/** Permission as it is each time the screen returns, so switching it on in the settings sets the reminders again. */
export function useReminders() {
  const [state, setState] = useState<Permission>()
  const refresh = useCallback(() => {
    void permission().then(setState)
    void syncReminders()
  }, [])
  useOnReturn(refresh)
  const ask = async () => {
    setState(await askPermission())
    void syncReminders()
    void registerPush()
  }
  return { state, ask }
}
