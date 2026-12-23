import type { AppointmentDetail } from '@liver-care/contracts'
import {
  appointmentStatusLabel,
  appointmentTimeVn,
  contacts,
  VIDEO_CALLBACK_NOTE,
  videoDeniedMessage,
} from '@liver-care/core'
import { Body, Btn, Caption, Pill } from '@liver-care/ui'
import { router } from 'expo-router'
import { Phone } from 'lucide-react-native'
import { Linking } from 'react-native'
import { Text, YStack } from 'tamagui'

/** Room pieces shared by the screen and the native LiveKit stage (M4-L11). */
const dmy = (isoDate: string) => isoDate.split('-').reverse().join('/')

export const leaveRoom = () => (router.canGoBack() ? router.back() : router.replace('/patient/record/appointments'))

/** Two identifiers from the API by appointment id (D-38), plus the emergency line (HZ-02, HZ-63). */
export function Header({ appt }: { appt: AppointmentDetail }) {
  return (
    <YStack gap={4}>
      <Text fontFamily="$body" fontSize="$6" fontWeight="700" color="$surface">
        {appt.patient.fullName}
      </Text>
      <Text fontFamily="$body" fontSize="$3" color="$surface">
        Ngày sinh {dmy(appt.patient.dateOfBirth)} · Mã {appt.patient.code}
      </Text>
      <Caption color="$lineStrong">Hẹn lúc {appointmentTimeVn(appt.at)} (giờ Việt Nam)</Caption>
      <Pill tint={appt.status === 'daXacNhan' ? 'stable' : 'caution'}>{appointmentStatusLabel[appt.status]}</Pill>
      <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="#F3B3AD">
        Khẩn cấp: gọi {contacts.emergency} / gọi khoa {contacts.department}. Không dùng gọi video cho tình huống khẩn
        cấp.
      </Text>
    </YStack>
  )
}

/** Every failure path: in-person or phone visit, the department number and the department's call-back (HZ-63, D-29). */
export function Fallback() {
  const m = videoDeniedMessage(null)
  return (
    <YStack gap={6}>
      <Body small>{m.fallback}</Body>
      <Body small strong>
        Số khoa: {m.phone}
      </Body>
      <Body small>{VIDEO_CALLBACK_NOTE}</Body>
      <Btn
        tone="secondary"
        size="sm"
        icon={Phone}
        alignSelf="flex-start"
        onPress={() => Linking.openURL(`tel:${m.phone.replace(/\s/g, '')}`)}
      >
        Gọi khoa
      </Btn>
    </YStack>
  )
}
