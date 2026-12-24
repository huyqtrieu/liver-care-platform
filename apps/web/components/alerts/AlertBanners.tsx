'use client'

import { alertBanners, fmt } from '@liver-care/core'
import { Btn, Caption, Notice } from '@liver-care/ui'
import { Bell, BellOff } from 'lucide-react-native'
import { XStack, YStack } from 'tamagui'
import { refreshAlerts, setSound, useAlertWatch } from '@/lib/client/alertWatch'

/** What is wrong with the alerts or the alerting itself, when the list was last confirmed, and the sound (M5-L8b). */
export function AlertBanners({ onRetry }: { onRetry?: () => void }) {
  const { summary, updatedAt, stale, sound } = useAlertWatch()
  const at = updatedAt ? fmt.time(new Date(updatedAt).toISOString()) : undefined
  return (
    <YStack gap={8}>
      {stale && (
        <Notice
          text={
            at
              ? `Mất kết nối, danh sách có thể đã cũ. Cập nhật lần cuối lúc ${at}.`
              : 'Chưa kết nối được máy chủ, chưa có danh sách cảnh báo.'
          }
          onRetry={() => {
            void refreshAlerts('interactive')
            onRetry?.()
          }}
        />
      )}
      {summary &&
        alertBanners(summary).map((b) => (
          <Notice key={b.text} tone={b.tone === 'danger' ? 'danger' : 'caution'} text={b.text} />
        ))}
      <XStack gap={12} alignItems="center" flexWrap="wrap">
        <Btn
          tone={sound === 'on' ? 'quiet' : 'secondary'}
          size="sm"
          icon={sound === 'on' ? Bell : BellOff}
          onPress={() => void setSound(sound !== 'on')}
        >
          {sound === 'on' ? 'Tắt âm báo' : 'Âm báo đang tắt, bấm để bật'}
        </Btn>
        {at && !stale && <Caption>Cập nhật lúc {at}. Khi màn hình khóa, trang này không báo cảnh báo mới.</Caption>}
      </XStack>
    </YStack>
  )
}
