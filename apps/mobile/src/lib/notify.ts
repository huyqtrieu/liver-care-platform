import { reminderText } from '@liver-care/core'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { REAL_API } from './api/mode'

/** What reminders (M5-L13) and push (M5-L18) share: one permission, asked once, and the Android channels. */
export const HERE = REAL_API && Platform.OS !== 'web'
/** The names of `platform/push.ts` in the API; a push to an unknown channel would fall into a silent default one. */
export const CHANNEL = { appointments: 'appointments', urgent: 'urgent', general: 'general' } as const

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
export const permission = async (): Promise<Permission> =>
  HERE ? read(await Notifications.getPermissionsAsync()) : 'unsupported'

export async function channels(): Promise<void> {
  if (Platform.OS !== 'android') return
  const { HIGH, MAX, DEFAULT } = Notifications.AndroidImportance
  await Notifications.setNotificationChannelAsync(CHANNEL.appointments, { name: reminderText.title, importance: HIGH })
  await Notifications.setNotificationChannelAsync(CHANNEL.urgent, { name: 'Thông báo khẩn', importance: MAX })
  await Notifications.setNotificationChannelAsync(CHANNEL.general, { name: 'Thông báo chung', importance: DEFAULT })
}

/** Call it only after telling the person what for. Android 13+ shows its question only once a channel exists. */
export async function askPermission(): Promise<Permission> {
  await channels()
  return read(await Notifications.requestPermissionsAsync())
}
