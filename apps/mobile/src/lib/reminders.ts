import { planReminders, reminderText } from '@liver-care/core'
import * as Notifications from 'expo-notifications'
import { useCallback, useState } from 'react'
import { Platform } from 'react-native'
import { patientAppointments } from './api/appointments'
import { ApiError } from './api/client'
import { REAL_API } from './api/mode'
import { myRecords } from './api/records'
import { useOnReturn } from './useOnReturn'

/** Appointment reminders set on the phone, so they fire without a network (M5-L13, FR-1203). Expo web has none. */
const HERE = REAL_API && Platform.OS !== 'web'
const CHANNEL = 'appointments'

if (HERE)
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })

/** `blocked`: the system asks only once; after a no, only the phone's settings can change it. */
export type Permission = 'unsupported' | 'granted' | 'ask' | 'blocked'
const read = (p: Notifications.NotificationPermissionsStatus): Permission =>
  p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    ? 'granted'
    : p.canAskAgain
      ? 'ask'
      : 'blocked'
const permission = async (): Promise<Permission> =>
  HERE ? read(await Notifications.getPermissionsAsync()) : 'unsupported'

// Android 13+ shows its question only once a channel exists.
const channel = () =>
  Platform.OS === 'android'
    ? Notifications.setNotificationChannelAsync(CHANNEL, {
        name: reminderText.title,
        importance: Notifications.AndroidImportance.HIGH,
      })
    : undefined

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
    await channel()
    for (const id of cancel) if (mine === current) await Notifications.cancelScheduledNotificationAsync(id)
    for (const { id, at } of add) {
      if (mine !== current) return
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { ...reminderText },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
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
    await channel()
    setState(read(await Notifications.requestPermissionsAsync()))
    void syncReminders()
  }
  return { state, ask }
}
