import { contacts } from '@liver-care/core'
import { Body, Btn, Caption, EmptyState } from '@liver-care/ui'
import { WifiOff } from 'lucide-react-native'
import { useState } from 'react'
import { Linking } from 'react-native'
import { YStack } from 'tamagui'
import { Page } from './Page'

const call = (n: string) => Linking.openURL(`tel:${n.replace(/\s/g, '')}`).catch(() => undefined)

/** App start without a connection: the session is still valid, so retry instead of asking to sign in again. */
export function OfflineStart({ onRetry, onSignIn }: { onRetry: () => Promise<void>; onSignIn: () => void }) {
  const [busy, setBusy] = useState(false)
  const retry = () => {
    setBusy(true)
    onRetry().finally(() => setBusy(false))
  }
  return (
    <Page bottomSpace={32}>
      <EmptyState
        icon={WifiOff}
        title="Không kết nối được máy chủ"
        body="Bạn vẫn đang đăng nhập. Kiểm tra kết nối mạng rồi thử lại."
      />
      <YStack gap={12}>
        <Btn disabled={busy} onPress={retry}>
          {busy ? 'Đang kết nối…' : 'Thử lại'}
        </Btn>
        <Btn tone="quiet" disabled={busy} onPress={onSignIn}>
          Đăng nhập lại
        </Btn>
      </YStack>
      {/* Emergency numbers never wait for the network. */}
      <YStack gap={12}>
        <Btn tone="danger" onPress={() => call(contacts.emergency)}>
          {`Gọi cấp cứu ${contacts.emergency}`}
        </Btn>
        <Btn tone="secondary" onPress={() => call(contacts.department)}>
          {`Gọi khoa ${contacts.department}`}
        </Btn>
        <Caption>{contacts.departmentLabel}</Caption>
        {/* Nothing about a report is kept on the phone, so this is said to everybody (M5-R1b). Wording: proposal. */}
        <Body>{`Dấu hiệu nặng thì gọi ${contacts.emergency}. Đã gửi báo cáo mà khoa chưa gọi lại thì gọi khoa.`}</Body>
      </YStack>
    </Page>
  )
}
