import { Body, Btn, Notice, Surface } from '@liver-care/ui'
import { useCallback, useState } from 'react'
import { Linking } from 'react-native'
import { askPermission, type Permission, permission } from '@/lib/notify'
import { PUSH, registerPush } from '@/lib/push'
import { useOnReturn } from '@/lib/useOnReturn'

/** Staff know whether this phone rings when the app is closed (M5-L18). Says nothing while push is off for everybody. */
export function PushNotice() {
  const [state, setState] = useState<Permission>()
  useOnReturn(useCallback(() => void permission().then(setState), []))
  if (!PUSH || state === undefined || state === 'granted' || state === 'unsupported') return null
  if (state === 'blocked')
    return (
      <Surface padding={16} gap={12} borderColor="$danger">
        <Notice text="Thông báo đang tắt: máy này KHÔNG nhận cảnh báo khi ứng dụng đóng. Bật thông báo trong Cài đặt của máy." />
        <Btn tone="secondary" onPress={() => void Linking.openSettings()}>
          Mở Cài đặt
        </Btn>
      </Surface>
    )
  return (
    <Surface padding={16} gap={12}>
      <Body>
        Bật thông báo để máy này nhận cảnh báo cả khi ứng dụng đóng. Thông báo không có tên người bệnh hay nội dung.
      </Body>
      <Btn
        onPress={() =>
          void askPermission().then((next) => {
            setState(next)
            void registerPush()
          })
        }
      >
        Bật thông báo
      </Btn>
    </Surface>
  )
}
