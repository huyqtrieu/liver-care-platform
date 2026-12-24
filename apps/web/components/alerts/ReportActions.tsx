'use client'

import type { ReviewOutcome } from '@liver-care/contracts'
import { alertWriteError, reviewOutcomeLabel } from '@liver-care/core'
import { Btn, Caption, Chip, Notice } from '@liver-care/ui'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { acknowledge, reviewReport } from '@/lib/client/alerts'
import { refreshAlerts } from '@/lib/client/alertWatch'
import { BffError } from '@/lib/client/fetch'

export interface ActionTarget {
  reportId: string
  alertId: string | null
  /** Somebody took the alert already. */
  taken: boolean
  /** A danger or unclassified report cannot be closed without a result. */
  needsOutcome: boolean
  who: string
}

/**
 * "Đã nhận" and "Đã xử lý" are two steps and two buttons (D-04, GAP-01). Nothing changes on screen before the server
 * answered: an acknowledgement that did not arrive must not look like one (HZ-01).
 */
export function ReportActions({ target, onChanged }: { target: ActionTarget; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [outcome, setOutcome] = useState<ReviewOutcome>()
  const [notice, setNotice] = useState<{ text: string; tone: 'danger' | 'info' }>()

  const run = async (step: 'ack' | 'review', write: () => Promise<unknown>, done?: string) => {
    setBusy(true)
    setNotice(undefined)
    try {
      await write()
      setAsking(false)
      setOutcome(undefined)
      if (done) setNotice({ text: done, tone: 'info' })
    } catch (e) {
      setNotice({ text: alertWriteError(e instanceof BffError ? e : {}, step), tone: 'danger' })
    } finally {
      setBusy(false)
      onChanged()
      void refreshAlerts('interactive')
    }
  }

  const { alertId } = target
  if (alertId && !target.taken)
    return (
      <YStack gap={8} alignItems="flex-end">
        <Btn
          tone="danger"
          size="sm"
          disabled={busy}
          aria-label={`Đã nhận cảnh báo của ${target.who}`}
          onPress={() => run('ack', () => acknowledge(alertId))}
        >
          {busy ? 'Đang ghi nhận' : 'Đã nhận'}
        </Btn>
        {notice && <Notice text={notice.text} tone={notice.tone} onClose={() => setNotice(undefined)} />}
      </YStack>
    )

  return (
    <YStack gap={8} alignItems="flex-end">
      {!asking && (
        <Btn
          tone="secondary"
          size="sm"
          aria-label={`Đã xử lý báo cáo của ${target.who}, ghi kết quả`}
          onPress={() => setAsking(true)}
        >
          Đã xử lý
        </Btn>
      )}
      {asking && (
        <YStack gap={8} padding={12} borderWidth={1} borderColor="$lineStrong" borderRadius={12} maxWidth={420}>
          <Caption fontWeight="600">
            {target.needsOutcome ? 'Kết quả xử lý' : 'Kết quả xử lý (có thể bỏ trống nếu chỉ cần đọc)'}
          </Caption>
          <XStack gap={8} flexWrap="wrap" role="radiogroup" aria-label="Kết quả xử lý">
            {(Object.keys(reviewOutcomeLabel) as ReviewOutcome[]).map((o) => (
              <Chip
                key={o}
                role="radio"
                selected={outcome === o}
                onPress={() => setOutcome(outcome === o ? undefined : o)}
              >
                {reviewOutcomeLabel[o]}
              </Chip>
            ))}
          </XStack>
          {outcome === 'khongLienLacDuoc' && (
            <Caption>Ghi lại lần gọi này. Báo cáo vẫn mở để người khác gọi tiếp.</Caption>
          )}
          <XStack gap={8} justifyContent="flex-end">
            <Btn tone="quiet" size="sm" onPress={() => setAsking(false)}>
              Thôi
            </Btn>
            <Btn
              size="sm"
              disabled={busy || (target.needsOutcome && !outcome)}
              onPress={() =>
                run(
                  'review',
                  () => reviewReport(target.reportId, outcome),
                  outcome === 'khongLienLacDuoc' ? 'Đã ghi lần gọi. Báo cáo vẫn mở.' : undefined,
                )
              }
            >
              {busy ? 'Đang lưu' : 'Lưu'}
            </Btn>
          </XStack>
        </YStack>
      )}
      {notice && <Notice text={notice.text} tone={notice.tone} onClose={() => setNotice(undefined)} />}
    </YStack>
  )
}
