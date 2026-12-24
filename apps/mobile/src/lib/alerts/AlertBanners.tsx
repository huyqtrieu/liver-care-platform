import { alertBanners, fmt } from '@liver-care/core'
import { Caption, Notice } from '@liver-care/ui'
import { YStack } from 'tamagui'
import { PUSH } from '@/lib/push'
import { refreshWatch, useAlertWatch } from './watch'

export function AlertBanners({ onRetry }: { onRetry?: () => void }) {
  const { summary, updatedAt, stale } = useAlertWatch()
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
            void refreshWatch()
            onRetry?.()
          }}
        />
      )}
      {summary &&
        alertBanners(summary).map((b) => (
          <Notice key={b.text} tone={b.tone === 'danger' ? 'danger' : 'caution'} text={b.text} />
        ))}
      {at && !stale && (
        <Caption>{`Cập nhật lúc ${at}. ${PUSH ? 'Khi ứng dụng đóng hoặc khóa, cảnh báo chỉ tới bằng thông báo của máy.' : 'Máy này chỉ báo khi ứng dụng đang mở và chưa khóa.'}`}</Caption>
      )}
    </YStack>
  )
}
