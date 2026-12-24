import { Body, Btn, Surface } from '@liver-care/ui'
import { useCallback, useRef, useState } from 'react'
import { Linking } from 'react-native'
import { allowReminders, type ReminderState, reminderState } from '@/lib/reportReminders'
import { useOnReturn } from '@/lib/useOnReturn'

/**
 * Says when this phone will not remind, or may do it late (M5-R2, HZ-74): silence must never read as "khoa đã nhận".
 * Says nothing when it will.
 */
export function ReportReminderNotice({
  remind,
  failed,
}: {
  /** `asked`: the person just allowed it here. */
  remind: (asked: boolean) => void
  /** The phone did not take the reminder. */
  failed: boolean
}) {
  const [state, setState] = useState<ReminderState>()
  const latest = useRef(remind)
  latest.current = remind
  useOnReturn(
    useCallback(() => {
      void reminderState().then(setState)
      // The person may come back from the settings with it allowed: set the reminder again, the same one.
      latest.current(false)
    }, []),
  )
  if (!state || state === 'unsupported') return null
  if (state === 'granted')
    return failed ? (
      <Surface padding={16}>
        <Body>Máy này không đặt được lời nhắc gọi khoa. Đừng chờ lời nhắc.</Body>
      </Surface>
    ) : null
  const allow = async () => {
    setState(await allowReminders(state))
    remind(true)
  }
  return (
    <Surface padding={16} gap={12}>
      <Body>
        {state === 'late'
          ? 'Máy này có thể nhắc gọi khoa trễ hơn một giờ. Đừng chờ lời nhắc. Cho phép báo thức để máy nhắc đúng giờ.'
          : 'Máy này sẽ không nhắc bạn gọi khoa, vì thông báo đang tắt. Đừng chờ lời nhắc.'}
      </Body>
      <Btn
        tone="secondary"
        onPress={state === 'blocked' ? () => void Linking.openSettings() : () => void allow().catch(() => undefined)}
      >
        {state === 'late' ? 'Cho phép báo thức' : state === 'ask' ? 'Bật thông báo' : 'Mở Cài đặt'}
      </Btn>
    </Surface>
  )
}
