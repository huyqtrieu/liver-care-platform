import { api, authPolicy, demo, fmt } from '@liver-care/core'
import { Btn, Caption, EmptyState, Notice, Num } from '@liver-care/ui'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { Link2Off } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { OtpInput } from '@/lib/OtpInput'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { nextRoute } from '@/lib/session'

const showDemo = __DEV__ || process.env.EXPO_PUBLIC_DEMO === '1'
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function OtpScreen() {
  const { phone } = useLocalSearchParams<{ phone?: string }>()
  // The sign-in screen just sent a code, so the resend wait starts now.
  const [left, setLeft] = useState<number>(authPolicy.otpResendSec)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [unlinked, setUnlinked] = useState(false)

  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  if (!phone) return <Redirect href="/" />

  const verify = async (code: string) => {
    setBusy(true)
    setError(undefined)
    try {
      const me = await api.verifyOtp(phone, code)
      if (!me.links.length) {
        // A known phone whose links are all pending or revoked is signed in by the api: sign it out again.
        await api.logout()
        setUnlinked(true)
      } else router.replace(nextRoute(me))
    } catch (e) {
      const msg = (e as Error).message
      setError(msg)
      setAttempt((a) => a + 1) // clears the cells
      // No live code (reload, deep link, used up): offer a new one now instead of a dead-end countdown.
      if (/hết (hạn|hiệu lực)/.test(msg)) setLeft(0)
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError(undefined)
    try {
      const r = await api.requestOtp(phone)
      setLeft(r.resendAfterSec)
      setAttempt((a) => a + 1)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Page bottomSpace={32}>
      <ScreenHeader back="Đăng nhập" title="Nhập mã xác nhận" />
      {unlinked ? (
        // No self-registration: an account exists only once the department has linked the phone to a record.
        <EmptyState
          icon={Link2Off}
          title="Số này chưa được liên kết với hồ sơ nào"
          body="Khoa tạo tài khoản khi bạn đến khám. Hỏi điều dưỡng tại quầy."
        />
      ) : (
        <YStack gap={16}>
          <Caption fontSize="$2" lineHeight="$2">
            Mã gửi tới {fmt.maskPhone(phone)}
          </Caption>
          <OtpInput key={attempt} onComplete={verify} disabled={busy} />
          {showDemo && (
            <Caption>
              Bản thử: mã là{' '}
              <Num scale="small" color="$inkMuted">
                {demo.otp}
              </Num>
              .
            </Caption>
          )}
          {error ? <Notice text={error} /> : null}
          {left > 0 ? (
            <XStack minHeight={48} alignItems="center" gap={4}>
              <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$inkMuted">
                Gửi lại sau
              </Text>
              <Num scale="small" color="$inkMuted">
                {mmss(left)}
              </Num>
            </XStack>
          ) : (
            <Btn tone="quiet" alignSelf="flex-start" paddingHorizontal={8} marginLeft={-8} onPress={resend}>
              Gửi lại mã
            </Btn>
          )}
        </YStack>
      )}
    </Page>
  )
}
