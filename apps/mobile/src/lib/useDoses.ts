import { api, fmt, type Medication } from '@liver-care/core'
import { useOptimistic, useQuery } from '@liver-care/ui'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useCan } from './session'

export interface Dose {
  med: Medication
  time: string
  key: string
}

/** Today's doses for one patient, with optimistic toggling shared by "Hôm nay" and "Thuốc". */
export function useDoses(patientId: string) {
  // Re-read on focus and on return to the foreground: tabs stay mounted, and an app left open overnight must not
  // show yesterday's ticks as today's (a missed dose would look taken).
  const [date, setDate] = useState(fmt.todayKey)
  const q = useQuery(async () => {
    const [meds, logs] = await Promise.all([api.meds(patientId), api.doses(patientId, date)])
    const doses: Dose[] = meds
      .flatMap((med) => med.times.map((time) => ({ med, time, key: `${med.id}@${time}` })))
      .sort((a, b) => a.time.localeCompare(b.time))
    return { doses, taken: new Set(logs.map((l) => `${l.medId}@${l.time}`)) }
  }, [patientId, date])
  const { reload, refresh: refetch } = q
  const refresh = useCallback(() => {
    setDate(fmt.todayKey())
    reload()
  }, [reload])
  useFocusEffect(refresh)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh())
    return () => sub.remove()
  }, [refresh])

  /** Pull to refresh: moves to today's date first, like the focus reload, but keeps the list on screen. */
  const pull = useCallback(() => {
    setDate(fmt.todayKey())
    return refetch()
  }, [refetch])

  const opt = useOptimistic(q.data, q.setData)
  // A view-only link sees the schedule but cannot tick doses; screens hide the control on canLog false.
  const canLog = useCan('med:log')

  const toggle = (d: Dose) => {
    if (!q.data || !canLog) return
    const isTaken = q.data.taken.has(d.key)
    const taken = new Set(q.data.taken)
    if (isTaken) taken.delete(d.key)
    else taken.add(d.key)
    // On failure flip back only this dose: a dose ticked meanwhile that did save stays ticked.
    const undo = (cur: { doses: Dose[]; taken: Set<string> }) => {
      const t = new Set(cur.taken)
      if (isTaken) t.add(d.key)
      else t.delete(d.key)
      return { ...cur, taken: t }
    }
    opt.run({ ...q.data, taken }, () => api.setDose({ medId: d.med.id, time: d.time, date }, !isTaken), undo)
  }

  return { ...q, refresh: pull, toggle, canLog, saveError: opt.error, clearError: opt.clearError }
}

/** A dose slot ('HH:MM') is past due once the clock passes it; Hôm nay and Thuốc share this rule. */
export const isPast = (time: string, now = new Date()) => time < fmt.time(now.toISOString())

/** Earliest untaken dose today, so a missed dose surfaces before the upcoming one. */
export function nextDose(
  doses: Dose[],
  taken: Set<string>,
  now = new Date(),
): (Dose & { overdue: boolean; overdueCount: number }) | undefined {
  const d = doses.find((x) => !taken.has(x.key))
  return (
    d && {
      ...d,
      overdue: isPast(d.time, now),
      overdueCount: doses.filter((x) => !taken.has(x.key) && isPast(x.time, now)).length,
    }
  )
}
