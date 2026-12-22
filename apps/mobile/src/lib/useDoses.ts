import { api, fmt, type Medication } from '@liver-care/core'
import { useOptimistic, useQuery } from '@liver-care/ui'
import { useCan } from './session'

export interface Dose {
  med: Medication
  time: string
  key: string
}

/** Today's doses for one patient, with optimistic toggling shared by "Hôm nay" and "Thuốc". */
export function useDoses(patientId: string) {
  const date = fmt.todayKey()
  const q = useQuery(async () => {
    const [meds, logs] = await Promise.all([api.meds(patientId), api.doses(patientId, date)])
    const doses: Dose[] = meds
      .flatMap((med) => med.times.map((time) => ({ med, time, key: `${med.id}@${time}` })))
      .sort((a, b) => a.time.localeCompare(b.time))
    return { doses, taken: new Set(logs.map((l) => `${l.medId}@${l.time}`)) }
  }, [patientId])

  const opt = useOptimistic(q.data, q.setData)
  // A view-only link sees the schedule but cannot tick doses; screens hide the control on canLog false.
  const canLog = useCan('med:log')

  const toggle = (d: Dose) => {
    if (!q.data || !canLog) return
    const isTaken = q.data.taken.has(d.key)
    const taken = new Set(q.data.taken)
    if (isTaken) taken.delete(d.key)
    else taken.add(d.key)
    opt.run({ ...q.data, taken }, () => api.setDose({ medId: d.med.id, time: d.time, date }, !isTaken))
  }

  return { ...q, toggle, canLog, error: opt.error ?? q.error, clearError: opt.clearError }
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
