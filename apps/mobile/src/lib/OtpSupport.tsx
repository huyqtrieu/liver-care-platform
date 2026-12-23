import { otpSupport } from '@liver-care/core'
import { Body, Btn, Disclosure } from '@liver-care/ui'
import { Phone } from 'lucide-react-native'
import { Linking } from 'react-native'
import { YStack } from 'tamagui'

/**
 * GAP-24 (M2-L8c): "Không nhận được mã?" with the department's number. Folded while things go well; on an error
 * branch (`open`) it stays shown, with no way to hide it.
 */
export function OtpSupport({ open = false }: { open?: boolean }) {
  const content = (
    <YStack gap={10}>
      <Body small>{otpSupport.body}</Body>
      <Btn
        tone="secondary"
        icon={Phone}
        alignSelf="flex-start"
        onPress={() => Linking.openURL(`tel:${otpSupport.phone.replace(/\s/g, '')}`)}
      >
        {`Gọi khoa ${otpSupport.phone}`}
      </Btn>
    </YStack>
  )
  if (!open)
    return (
      <Disclosure label={otpSupport.label} openLabel={otpSupport.label}>
        {content}
      </Disclosure>
    )
  return (
    <YStack gap={8}>
      <Body small strong>
        {otpSupport.label}
      </Body>
      {content}
    </YStack>
  )
}
