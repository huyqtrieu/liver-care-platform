import { api, contacts, demo, RateLimitedError, signInNotice } from '@liver-care/core'
import { AppLogo, Body, Btn, Caption, DemoPicker, Notice, TextField, Title, useMe } from '@liver-care/ui'
import { Redirect, router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { YStack } from 'tamagui'
import { requestOtp } from '@/lib/api/auth'
import { REAL_API } from '@/lib/api/mode'
import { OtpSupport } from '@/lib/OtpSupport'
import { Page } from '@/lib/Page'
import { takeUnsent } from '@/lib/report/unsent'
import { demoAccounts, demoStaff, nextRoute, webOnly } from '@/lib/session'

// [mock] Demo accounts never ship: only in dev builds or a build made with EXPO_PUBLIC_DEMO=1.
const showDemo = __DEV__ || process.env.EXPO_PUBLIC_DEMO === '1'

/** National number without the leading 0 (9 digits), grouped as typed: "903 412 118". */
function national(raw: string) {
  const d = raw.replace(/\D/g, '').replace(/^84/, '').replace(/^0/, '').slice(0, 9)
  return {
    digits: d,
    shown: [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(' '),
  }
}

export default function SignIn() {
  const me = useMe()
  const insets = useSafeAreaInsets()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const { digits, shown } = national(phone)
  useFocusEffect(
    useCallback(() => {
      if (takeUnsent())
        setNotice(
          `Phiên đăng nhập hết hạn khi đang gửi báo cáo triệu chứng. Báo cáo đó có thể CHƯA tới khoa. Có dấu hiệu nặng thì gọi ${contacts.emergency} hoặc khoa ${contacts.department}; đăng nhập lại để ghi lại.`,
        )
    }, []),
  )

  // Admin and DPO are signed out by the handler below; never route them in.
  if (me && !webOnly(me)) return <Redirect href={nextRoute(me)} />

  const requestCode = async () => {
    if (digits.length !== 9) return setError('Số điện thoại chưa đúng. Nhập 9 số sau +84, ví dụ 903 412 118.')
    setBusy(true)
    setError(undefined)
    try {
      await (REAL_API ? requestOtp(`0${digits}`) : api.requestOtp(`0${digits}`))
      router.push({
        pathname: '/login/otp',
        params: { phone: `0${digits}` },
      })
    } catch (e) {
      const n =
        e instanceof RateLimitedError ? signInNotice({ kind: 'rateLimited', retryAfterSec: e.retryAfterSec }) : null
      setError(n ? `${n.title}. ${n.body}` : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const demoSignIn = async (userId: string) => {
    setNotice(undefined)
    try {
      const signed = await api.demoLogin(userId)
      if (webOnly(signed)) {
        await api.logout()
        setNotice('Tài khoản quản trị chỉ dùng trên web.')
      }
      // Everyone else: the Redirect above routes them as a real sign-in would.
    } catch (e) {
      setNotice((e as Error).message)
    }
  }

  return (
    <YStack flex={1}>
      <Page bottomSpace={32}>
        <YStack gap={8} paddingTop={24}>
          <YStack marginBottom={20}>
            <AppLogo />
          </YStack>
          <Title>Đăng nhập</Title>
          <Body muted>Người bệnh và người nhà đăng nhập bằng số điện thoại đã đăng ký với khoa.</Body>
        </YStack>

        <YStack gap={16}>
          <TextField
            label="Số điện thoại"
            prefix="+84"
            inputMode="tel"
            tabular
            autoComplete="tel-national"
            placeholder="9xx xxx xxx"
            value={shown}
            onChangeText={(v) => {
              setPhone(v)
              setError(undefined)
            }}
            error={error}
            onSubmit={requestCode}
          />
          <Btn onPress={requestCode} disabled={busy}>
            {busy ? 'Đang gửi mã' : 'Nhận mã'}
          </Btn>
          {error && <OtpSupport open />}
          <Btn tone="quiet" alignSelf="center" onPress={() => router.push('/login/staff')}>
            Nhân viên y tế đăng nhập
          </Btn>
        </YStack>

        {notice ? <Notice tone="caution" text={notice} onClose={() => setNotice(undefined)} /> : null}
      </Page>
      {showDemo && (
        <DemoPicker
          bottom={insets.bottom + 20}
          groups={[
            {
              label: 'Người bệnh hoặc người nhà',
              items: demoAccounts.map((a) => ({
                id: a.userId,
                title: a.title,
                sub: a.body,
                onPick: () => demoSignIn(a.userId),
              })),
            },
            {
              label: 'Nhân viên y tế',
              items: demoStaff.map((st) => ({
                id: st.userId,
                title: st.body,
                sub: st.title,
                onPick: () => demoSignIn(st.userId),
              })),
            },
          ]}
          footer={<Caption>Bản thử: chọn để đăng nhập ngay. Nếu nhập số điện thoại, mã thử là {demo.otp}.</Caption>}
        />
      )}
    </YStack>
  )
}
