import {
  AccountStatusError,
  api,
  authPolicy,
  demo,
  fmt,
  RateLimitedError,
  type SignInNotice,
  signInNotice,
} from '@liver-care/core'
import { Body, Btn, Caption, EmptyState, Notice, Num } from '@liver-care/ui'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { Link2Off } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { me as fetchMe, requestOtp, verifyOtp } from '@/lib/api/auth'
import { ApiError } from '@/lib/api/client'
import { REAL_API } from '@/lib/api/mode'
import { myRecords } from '@/lib/api/records'
import { OtpInput } from '@/lib/OtpInput'
import { OtpSupport } from '@/lib/OtpSupport'
import { Page } from '@/lib/Page'
import { adopt } from '@/lib/realSession'
import { adoptReportReminders } from '@/lib/reportReminders'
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
  // No session to open (no active link, or the account is blocked): the screen says why (GAP-24).
  const [stop, setStop] = useState<SignInNotice>()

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
      if (REAL_API) {
        const linkStatuses = await verifyOtp(phone, code)
        const notice = signInNotice({ kind: 'signedIn', linkStatuses })
        if (notice) return setStop(notice)
        const real = await fetchMe()
        // Before the consent: a report can be sent there already, and its reminder needs the account (M5-R2).
        adoptReportReminders(real.id)
        // GAP-05 (M2-L17): consent per real record first, then the app (screens on the mock, GAP-28).
        if ((await myRecords()).data.some((r) => r.consentNeeded)) return router.replace('/login/activate')
        const me = await adopt(real)
        return me ? router.replace(nextRoute(me)) : setError('Không mở được ứng dụng. Thử lại.')
      }
      const { me, linkStatuses } = await api.verifyOtp(phone, code)
      const notice = signInNotice({ kind: 'signedIn', linkStatuses })
      if (me && !notice) router.replace(nextRoute(me))
      else setStop(notice ?? signInNotice({ kind: 'signedIn', linkStatuses: [] }) ?? undefined)
    } catch (e) {
      if (e instanceof AccountStatusError)
        return setStop(signInNotice({ kind: 'account', status: e.status }) ?? undefined)
      if (e instanceof ApiError && e.code === 'ACCOUNT_LOCKED') {
        const status = e.details.find((d) => d.startsWith('status:'))?.slice(7) ?? 'locked'
        return setStop(signInNotice({ kind: 'account', status }) ?? undefined)
      }
      const msg =
        e instanceof ApiError
          ? e.code === 'OTP_EXPIRED'
            ? 'Mã đã hết hiệu lực. Hãy nhận mã mới.'
            : e.details.includes('code:mismatch')
              ? 'Mã không đúng.'
              : 'Không xác minh được. Thử lại.'
          : (e as Error).message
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
      const r = await (REAL_API ? requestOtp(phone) : api.requestOtp(phone))
      setLeft(r.resendAfterSec)
      setAttempt((a) => a + 1)
    } catch (e) {
      const n =
        e instanceof RateLimitedError ? signInNotice({ kind: 'rateLimited', retryAfterSec: e.retryAfterSec }) : null
      setError(n ? `${n.title}. ${n.body}` : (e as Error).message)
      if (e instanceof RateLimitedError) setLeft(e.retryAfterSec)
    }
  }

  return (
    <Page bottomSpace={32}>
      <ScreenHeader back="Đăng nhập" title="Nhập mã xác nhận" />
      {stop ? (
        // No self-registration: only the department links a phone to a record, so every case points to the desk.
        <YStack gap={16}>
          <EmptyState icon={Link2Off} title={stop.title} body={stop.body} />
          <OtpSupport open />
        </YStack>
      ) : (
        <YStack gap={16}>
          <Body small muted>
            Mã gửi tới {fmt.maskPhone(phone)}
          </Body>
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
          {error ? <Notice tone="caution" text={error} /> : null}
          {left > 0 ? (
            <XStack minHeight={48} alignItems="center" gap={4}>
              <Body small muted>
                Gửi lại sau
              </Body>
              <Num scale="small" color="$inkMuted">
                {mmss(left)}
              </Num>
            </XStack>
          ) : (
            <Btn tone="quiet" alignSelf="flex-start" paddingHorizontal={8} marginLeft={-8} onPress={resend}>
              Gửi lại mã
            </Btn>
          )}
          {/* Every branch, not only errors: a code that never arrives is itself the error (GAP-24). */}
          <OtpSupport open={!!error} />
        </YStack>
      )}
    </Page>
  )
}
