import { authPolicy } from '@liver-care/core'
import { Num } from '@liver-care/ui'
import { type ComponentRef, useRef, useState } from 'react'
import { TextInput } from 'react-native'
import { XStack, YStack } from 'tamagui'

/**
 * Six code cells over one invisible input, so SMS autofill, paste and the number pad all work
 * as with a plain field. Remount it (change its key) to clear after a wrong code.
 */
export function OtpInput({
  onComplete,
  disabled,
  label = 'Mã xác nhận 6 số',
}: {
  onComplete: (code: string) => void
  disabled?: boolean
  label?: string
}) {
  const [code, setCode] = useState('')
  const [focused, setFocused] = useState(false)
  const ref = useRef<ComponentRef<typeof TextInput>>(null)
  const n = authPolicy.otpLength

  return (
    <YStack position="relative" alignSelf="flex-start" onPress={() => ref.current?.focus()}>
      <XStack gap={8} aria-hidden>
        {Array.from({ length: n }, (_, i) => (
          <YStack
            key={i}
            width={48}
            minHeight={56}
            borderRadius={12}
            borderWidth={focused && i === Math.min(code.length, n - 1) ? 2 : 1}
            borderColor={focused && i === Math.min(code.length, n - 1) ? '$brand' : '$control'}
            backgroundColor="$surface"
            alignItems="center"
            justifyContent="center"
            opacity={disabled ? 0.6 : 1}
          >
            <Num scale="large" maxFontSizeMultiplier={1.5}>
              {code[i] ?? ''}
            </Num>
          </YStack>
        ))}
      </XStack>
      <TextInput
        ref={ref}
        value={code}
        onChangeText={(v) => {
          const d = v.replace(/\D/g, '').slice(0, n)
          setCode(d)
          if (d.length === n) onComplete(d)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled}
        autoFocus
        aria-label={label}
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={n}
        caretHidden
        // Covers the cells so a tap anywhere focuses it; invisible, the cells show the digits.
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0, color: 'transparent' }}
      />
    </YStack>
  )
}
