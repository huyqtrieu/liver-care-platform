import type { SymptomReport } from '@liver-care/contracts'
import { endedReminders, REPORT_REMINDER, reportReminder, reportReminderText } from '@liver-care/core'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { serverClockOffset } from './api/client'
import { askPermission, CHANNEL, channels, HERE, type Permission, permission } from './notify'

/**
 * Reminders the phone sets by itself after a symptom report (M5-R2; FR-1203, HZ-48, HZ-50, HZ-52): they fire with the app
 * closed, without a network and with the server down. Expo web has none.
 */

// The real account (`MeResponse.id`). Never `useMe().id`: every caregiver runs as the same mock account (GAP-28).
let account: string | undefined

// One at a time and in order: the answer of the server must not overtake the reminder set on the press, nor a sign-out.
let queue: Promise<unknown> = Promise.resolve()
const inOrder = <T>(job: () => Promise<T>): Promise<T | undefined> => {
  const done = queue.then(job).catch(() => undefined)
  queue = done
  return done
}
const waiting = async () =>
  (await Notifications.getAllScheduledNotificationsAsync()).map((n) => ({ id: n.identifier, data: n.content.data }))
const cancel = async (ids: string[]) => {
  for (const id of ids) await Notifications.cancelScheduledNotificationAsync(id)
}

/** What this phone can do: `late` = Android may hold a reminder back for an hour or more (no exact alarms). */
export type ReminderState = Permission | 'late'
export async function reminderState(): Promise<ReminderState> {
  const state = await permission()
  if (state !== 'granted' || Platform.OS !== 'android') return state
  // Allowed for the app, but this kind switched off by hand.
  const channel = await Notifications.getNotificationChannelAsync(CHANNEL.urgent)
  if (channel?.importance === Notifications.AndroidImportance.NONE) return 'blocked'
  return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'granted' : 'late'
}
/** Asks for whatever is missing; Android opens its settings screen for exact alarms. */
export async function allowReminders(state: ReminderState): Promise<ReminderState> {
  if (state === 'late') await Notifications.requestExactAlarmPermissionsAsync()
  else await askPermission()
  return reminderState()
}

export interface Sending {
  key: string
  patientId: string
  noSymptoms: boolean
  /** Phone time of the latest press. */
  pressedAt: number
  report?: SymptomReport
}

/**
 * Sets, moves or drops the reminder of one report. `replaces`: the key of a report that was edited and sent anew.
 * False: the phone could not do it, and the screen has to say so (HZ-74).
 */
export async function remindReport(
  { key, patientId, noSymptoms, pressedAt, report }: Sending,
  replaces?: string,
): Promise<boolean> {
  const accountId = account
  if (!HERE) return true
  if (!accountId) return false
  const done = await inOrder(async () => {
    // Signed out, or somebody else signed in, while the report was on its way.
    if (accountId !== account) return true
    const identifier = REPORT_REMINDER + key
    const next = reportReminder({
      noSymptoms,
      pressedAt,
      report,
      offsetMs: serverClockOffset() ?? 0,
      now: Date.now(),
    })
    if (!next) await cancel([identifier])
    else if ((await permission()) === 'granted') {
      await channels()
      // The same identifier replaces the one that is waiting.
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { ...reportReminderText[next.text], data: { accountId, patientId, reportId: report?.id } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: next.at,
          channelId: CHANNEL.urgent,
          delivery: 'alarmClock',
        },
      })
    }
    if (replaces && replaces !== key) await cancel([REPORT_REMINDER + replaces])
    return true
  })
  return done ?? false
}

/** Reports as the server has them now: what staff dealt with needs no reminder any more. */
export function dropEndedReminders(reports: readonly SymptomReport[]): void {
  if (HERE) void inOrder(async () => cancel(endedReminders(await waiting(), { reports })))
}

/** Signed in or restored: reminders of another account go, those of this one stay (its session may have ended). */
export function adoptReportReminders(accountId: string): void {
  account = accountId
  if (HERE) void inOrder(async () => cancel(endedReminders(await waiting(), { accountId })))
}

/** Sign-out by the person: nothing of the account stays on the phone. */
export async function clearReportReminders(): Promise<void> {
  account = undefined
  if (!HERE) return
  await inOrder(async () => cancel((await waiting()).map((n) => n.id).filter((id) => id.startsWith(REPORT_REMINDER))))
}
