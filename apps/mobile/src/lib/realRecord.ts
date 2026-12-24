import type { MyRecords } from '@liver-care/contracts'
import { useQuery } from '@liver-care/ui'
import { useState } from 'react'
import { myRecords } from './api/records'

export type LinkedRecord = MyRecords['data'][number]

/**
 * The real record a family screen works on (M5-L10a, HZ-71): from `GET /v1/me/records`, never from the mock account the
 * other screens still run on (GAP-28). With several records nothing is chosen until the person chooses.
 */
export function useRealRecord() {
  const q = useQuery(() => myRecords(), [])
  const [picked, setPicked] = useState<string>()
  const list = q.data?.data
  const record = list?.length === 1 ? list[0] : list?.find((r) => r.patientId === picked)
  return { list, record, pick: setPicked, error: q.error, reload: q.reload }
}
