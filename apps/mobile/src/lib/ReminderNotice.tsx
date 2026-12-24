import { REMIND_BEFORE_MIN } from '@liver-care/core'
import { Body, Btn, Caption, Surface } from '@liver-care/ui'
import { Linking } from 'react-native'
import { useReminders } from './reminders'

const HOURS = REMIND_BEFORE_MIN / 60

/** What the phone will do, said before the system asks (M5-L13, D-31). */
export function ReminderNotice() {
  const { state, ask } = useReminders()
  if (state === undefined || state === 'unsupported') return null
  if (state === 'granted')
    return (
      <Caption>{`Máy này nhắc trước ${HOURS} giờ với lịch đã xác nhận. Khoa có thể đổi lịch sau đó, nên mở ứng dụng xem lại trước khi đi.`}</Caption>
    )
  return (
    <Surface padding={16} gap={12}>
      <Body>
        {state === 'ask'
          ? `Bật thông báo để máy nhắc trước ${HOURS} giờ, kể cả khi mất mạng. Câu nhắc không có tên người bệnh hay nội dung khám.`
          : 'Thông báo đang tắt nên máy này không nhắc lịch hẹn. Bật thông báo cho ứng dụng trong Cài đặt của máy.'}
      </Body>
      <Btn tone="secondary" onPress={state === 'ask' ? () => void ask() : () => void Linking.openSettings()}>
        {state === 'ask' ? 'Bật nhắc lịch hẹn' : 'Mở Cài đặt'}
      </Btn>
    </Surface>
  )
}
