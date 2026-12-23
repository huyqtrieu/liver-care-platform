'use client'

import { api, demo, homeFor, type Me } from '@liver-care/core'
import { Btn, Caption, DemoPicker, Notice, Num, SkeletonList, TextField, Title } from '@liver-care/ui'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { YStack } from 'tamagui'
import { AuthCard } from '@/components/Shell'
import { login, verifyMfa } from '@/lib/client/auth'
import { BffError } from '@/lib/client/fetch'
import { idleClock } from '@/lib/client/idle'
import { persist, restore } from '@/lib/demoSession'
import { REAL_AUTH } from '@/lib/mode'

// GAP-25 (FR-1001): one message for wrong password, unknown account and locked account alike; no lock status shown.
const GENERIC = 'Tên đăng nhập hoặc mật khẩu không đúng.'
const OFFLINE = 'Không kết nối được máy chủ. Thử lại sau ít phút.'
// [mock] demo accounts; shown only in development or when NEXT_PUBLIC_DEMO=1, and never with real sign-in.
const showDemo = !REAL_AUTH && (process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO === '1')
const unreachable = (e: unknown) => !(e instanceof BffError) || e.status >= 500
const demoUsers = [
  ['lqbao', 'Trưởng khoa', 'BS. Lâm Quốc Bảo'],
  ['ttha', 'Bác sĩ', 'BS. Trịnh Thu Hà, nhóm trẻ em'],
  ['hmduc', 'Bác sĩ', 'BS. Hoàng Minh Đức, nhóm người lớn'],
  ['pttruc', 'Điều dưỡng', 'ĐD. Phan Thanh Trúc'],
  ['mxphuc', 'Quản trị', 'Mai Xuân Phúc'],
] as const

/** Only same-site paths: '//evil.com' would leave the site. */
// Resolve against a placeholder origin (SSR-safe): URL parsing turns `/\\evil.com` into `//evil.com`, which leaves it.
const BASE = 'http://same.invalid'
const safeNext = (n: string | null) => {
  if (!n?.startsWith('/')) return undefined
  const u = new URL(n, BASE)
  return u.origin === BASE ? u.pathname + u.search + u.hash : undefined
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthCard>
          <SkeletonList rows={2} />
        </AuthCard>
      }
    >
      <Login />
    </Suspense>
  )
}

function Login() {
  const router = useRouter()
  const search = useSearchParams()
  const next = safeNext(search.get('next'))
  // Back from the activation page (M2-L14): the first sign-in uses the new password and the app just set up.
  const activated = search.get('kich-hoat') === '1'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState<string>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  // Demo only: fill both fields (back to step 1 if the 2FA step is open) so the tester just presses Đăng nhập.
  const pickDemo = (u: string) => {
    setChallenge(undefined)
    setCode('')
    setError(undefined)
    setUsername(u)
    setPassword(demo.password)
  }

  const signIn = async () => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      if (REAL_AUTH) {
        setChallenge((await login({ username: username.trim(), password })).challengeToken)
        setCode('')
      } else {
        const r = await api.login(username, password)
        if ('lockedUntil' in r) throw new Error(GENERIC)
        setChallenge(r.challengeId)
        setCode('')
      }
    } catch (e) {
      setError(REAL_AUTH && unreachable(e) ? OFFLINE : GENERIC)
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    if (busy || !challenge) return
    setBusy(true)
    setError(undefined)
    try {
      let me: Me | undefined
      if (REAL_AUTH) {
        idleClock.set((await verifyMfa({ challengeToken: challenge, code })).idleExpiresAt)
        me = await restore()
        if (!me) throw new Error('Tài khoản này không dùng được trên web.')
      } else me = await api.verifyMfa(challenge, code)
      persist(me)
      router.replace(next ?? homeFor(me))
    } catch (e) {
      setCode('') // a wrong code is retyped whole, never edited
      setBusy(false)
      if (!REAL_AUTH || !(e instanceof BffError)) return setError((e as Error).message)
      if (unreachable(e)) return setError(OFFLINE)
      // 429: the challenge is void after too many codes; 401: wrong code, or the challenge expired.
      if (e.code === 'RATE_LIMITED') {
        setChallenge(undefined)
        return setError('Nhập sai mã quá nhiều lần. Hãy đăng nhập lại.')
      }
      setError('Mã xác thực không đúng hoặc đã hết hạn.')
    }
  }

  const back = () => {
    setChallenge(undefined)
    setError(undefined)
    setCode('')
  }

  return (
    <>
      <AuthCard below={<Caption>Quên mật khẩu? Liên hệ quản trị hệ thống để nhận liên kết đặt lại.</Caption>}>
        {!challenge ? (
          <YStack gap={14}>
            <Title aria-level={1} fontSize="$5" lineHeight="$5">
              Đăng nhập nhân viên
            </Title>
            {activated && !error && (
              <Notice tone="info" text="Đã kích hoạt tài khoản. Đăng nhập bằng mật khẩu vừa đặt và mã xác thực." />
            )}
            {error && <Notice text={error} />}
            <TextField
              label="Tên đăng nhập"
              value={username}
              onChangeText={setUsername}
              autoComplete="username"
              onSubmit={signIn}
            />
            <TextField
              label="Mật khẩu"
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete="current-password"
              onSubmit={signIn}
            />
            <Btn onPress={signIn} disabled={busy || !username.trim() || !password}>
              {busy ? 'Đang kiểm tra…' : 'Đăng nhập'}
            </Btn>
          </YStack>
        ) : (
          <YStack gap={14}>
            <Title aria-level={1} fontSize="$5" lineHeight="$5">
              Xác thực hai bước
            </Title>
            <Caption>Nhập mã 6 số trong ứng dụng xác thực</Caption>
            {error && <Notice text={error} />}
            <TextField
              label="Mã xác thực"
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
              inputMode="numeric"
              tabular
              maxLength={6}
              autoComplete="one-time-code"
              onSubmit={verify}
            />
            <Btn onPress={verify} disabled={busy || code.length !== 6}>
              {busy ? 'Đang kiểm tra…' : 'Xác nhận'}
            </Btn>
            {/* optical: pull the quiet button's padding out so its text lines up with the fields */}
            <Btn tone="quiet" size="sm" alignSelf="flex-start" marginLeft={-12} onPress={back}>
              Quay lại
            </Btn>
            {showDemo && (
              <Caption>
                Mã thử <Num scale="small">{demo.totp}</Num>
              </Caption>
            )}
          </YStack>
        )}
      </AuthCard>
      {showDemo && (
        <DemoPicker
          groups={[
            {
              label: 'Chọn vai trò để điền sẵn',
              items: demoUsers.map(([u, role, who]) => ({
                id: u,
                title: role,
                sub: who,
                meta: u,
                onPick: () => pickDemo(u),
              })),
            },
          ]}
          footer={
            <Caption>
              Mật khẩu <Num scale="small">{demo.password}</Num> · Mã <Num scale="small">{demo.totp}</Num>
            </Caption>
          }
        />
      )}
    </>
  )
}
