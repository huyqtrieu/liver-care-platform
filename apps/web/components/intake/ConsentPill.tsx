'use client'

import { fmt } from '@liver-care/core'
import { Pill } from '@liver-care/ui'

/** Read-only in P0: where AI reading stands for this patient. Changing consent lives in the consent screen. */
export function ConsentPill({ aiOff, consent }: { aiOff: boolean; consent?: { granted: boolean; at?: string } }) {
  if (!consent) return null
  if (!consent.granted) return <Pill tint="caution">Người bệnh chưa đồng ý: nhập tay</Pill>
  // Known only after the server answered 503 once in this tab.
  if (aiOff) return <Pill>AI đọc thật: tắt</Pill>
  return (
    <Pill tint="stable">{consent.at ? `Đã đồng ý cho AI đọc (${fmt.date(consent.at)})` : 'Đã đồng ý cho AI đọc'}</Pill>
  )
}
