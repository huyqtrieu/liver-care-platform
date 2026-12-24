import type { SymptomReport } from '@liver-care/contracts'
import type { LinkedRecord } from '@/lib/realRecord'

type Sent = { record: LinkedRecord; report: SymptomReport }
const subs = new Set<(sent: Sent) => void>()

/** A report the server just stored, for the bar over the other screens: it must not need the network again (HZ-52). */
export const reportSent = (sent: Sent) => {
  for (const f of subs) f(sent)
}
export const onReportSent = (f: (sent: Sent) => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
