'use client'

import { fmt } from '@liver-care/core'
import { Caption, Pill } from '@liver-care/ui'

/** Read-only in P0: where AI reading stands for this patient. Changing consent lives in the consent screen. */
export function ConsentPill({ consent }: { consent?: { granted: boolean; at?: string } }) {
  if (!consent) return null
  if (!consent.granted) return <Pill tint="caution">Người bệnh chưa đồng ý: nhập tay</Pill>
  return <Caption>{consent.at ? `Đã đồng ý cho AI đọc (${fmt.date(consent.at)})` : 'Đã đồng ý cho AI đọc'}</Caption>
}
