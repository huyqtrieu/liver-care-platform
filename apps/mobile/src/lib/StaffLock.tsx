import { api, demo, IDLE_MS, idlePhase, lockOnReturn } from '@liver-care/core'
import { Avatar, Body, Btn, Caption, Notice, Num, Surface, TextField, useMe } from '@liver-care/ui'
import { router } from 'expo-router'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { AppState, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { YStack } from 'tamagui'
import { reauth, me as touchServer } from './api/auth'
import { ApiError } from './api/client'
import { REAL_API } from './api/mode'
import { backgroundStore } from './api/tokens'
import { onServerIdle, signOut, startsLocked } from './realSession'

const showDemo = __DEV__ || process.env.EXPO_PUBLIC_DEMO === '1'
// Real API: the screens still run on the mock (GAP-28), so touches send no request; one interactive /v1/me a minute
// stands in for them, so the server's idle clock follows the person. A screen left alone sends nothing.
const PING_MS = 60_000
let lastPing = 0
const keepAlive = () => {
  if (!REAL_API || Date.now() - lastPing < PING_MS) return
  lastPing = Date.now()
  void touchServer().catch(() => undefined)
}
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * Staff app lock (M2-L10, FR-1009, NFR-019, GAP-04 mobile): idle 15 min (warning from minute 13, `idlePhase` of M2-L9)
 * and 5 min in the background (`lockOnReturn`) both lock; the screen underneath stays mounted, so drafts survive.
 * Killed and reopened, a restored session starts locked unless it was away less than 5 min (`lockOnStart`, AF-08).
 * Unlock: password + TOTP only until OQ-069 settles biometrics/PIN. The app still runs on the mock; the API and the
 * `X-Activity` background helper arrive with M2-L5.
 */
export function StaffLock({ children }: { children: ReactNode }) {
  const me = useMe()
  const { top } = useSafeAreaInsets()
  const last = useRef(Date.now())
  const backgroundAt = useRef<number>(undefined)
  const [now, setNow] = useState(Date.now())
  const [locked, setLocked] = useState(startsLocked)
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000)
    const offIdle = onServerIdle(() => setLocked(true))
    return () => {
      clearInterval(tick)
      offIdle()
    }
  }, [])

  useEffect(() => {
    // In use, just locked or just unlocked: no time stored, so a kill from here opens locked.
    backgroundStore.set()
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        // iOS sends `inactive` first (app switcher, control centre) and may kill the app there: the first one counts.
        if (backgroundAt.current !== undefined) return
        backgroundAt.current = Date.now()
        if (!locked) backgroundStore.set(backgroundAt.current)
        return
      }
      if (lockOnReturn(backgroundAt.current, Date.now())) setLocked(true)
      backgroundAt.current = undefined
      backgroundStore.set()
    })
    return () => sub.remove()
  }, [locked])

  const { phase, msLeft } = idlePhase(last.current + IDLE_MS, now)
  useEffect(() => {
    if (phase === 'locked') setLocked(true)
  }, [phase])

  const unlock = async () => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      if (REAL_API) await reauth(pw, code)
      else await api.reauth(pw, code)
      last.current = Date.now()
      setLocked(false)
      setPw('')
      setCode('')
    } catch (e) {
      setCode('')
      if (!(e instanceof ApiError)) return setError((e as Error).message)
      // Past the 12 h cap the session is gone: sign in again.
      if (e.reason === 'sessionMax') return void signOut().then(() => router.replace('/'))
      setError(
        e.status === 0
          ? 'Không kết nối được máy chủ. Thử lại sau ít phút.'
          : 'Mật khẩu hoặc mã xác thực không đúng. Sai nhiều lần thì phiên kết thúc và cần đăng nhập lại.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    // Every touch counts as activity; the lock overlay sits on top and takes the touches while shown.
    <View
      style={{ flex: 1 }}
      onTouchStart={() => {
        if (locked) return
        last.current = Date.now()
        keepAlive()
      }}
    >
      {children}
      {!locked && phase === 'warning' && (
        <YStack position="absolute" top={top + 8} left={12} right={12} zIndex={50}>
          <Notice
            tone="caution"
            text={
              <>
                Phiên sẽ khóa sau{' '}
                <Num scale="small" color="$caution">
                  {mmss(msLeft)}
                </Num>{' '}
                do không thao tác
              </>
            }
            action={{
              label: 'Tiếp tục',
              onPress: () => {
                last.current = Date.now()
                setNow(Date.now())
              },
            }}
          />
        </YStack>
      )}
      {locked && me && (
        <YStack
          role="dialog"
          aria-modal
          aria-label="Phiên đã khóa"
          position="absolute"
          top={0}
          left={0}
          right={0}
          bottom={0}
          zIndex={100}
          backgroundColor="$paper"
          justifyContent="center"
          padding={16}
        >
          <Surface padding={16} gap={12}>
            <YStack alignItems="center" gap={8}>
              <Avatar name={me.name} size={48} />
              <Body strong>{me.name}</Body>
              <Caption textAlign="center">
                Ứng dụng đã khóa. Dữ liệu trên màn hình không cập nhật cho tới khi mở khóa. Nhập lại mật khẩu và mã xác
                thực để tiếp tục, màn hình đang dở được giữ nguyên.
              </Caption>
            </YStack>
            {error && <Notice text={error} />}
            <TextField label="Mật khẩu" value={pw} onChangeText={setPw} secure autoComplete="current-password" />
            <TextField
              label="Mã xác thực"
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
              inputMode="numeric"
              tabular
              maxLength={6}
              autoComplete="one-time-code"
              onSubmit={unlock}
            />
            <Btn onPress={unlock} disabled={busy || !pw || code.length !== 6}>
              {busy ? 'Đang kiểm tra…' : 'Mở khóa'}
            </Btn>
            <Btn
              tone="quiet"
              size="sm"
              alignSelf="center"
              onPress={async () => {
                await signOut()
                router.replace('/')
              }}
            >
              Đăng nhập tài khoản khác
            </Btn>
            {showDemo && (
              <Caption textAlign="center">
                Thử: <Num scale="small">{demo.password}</Num> · <Num scale="small">{demo.totp}</Num>
              </Caption>
            )}
          </Surface>
        </YStack>
      )}
    </View>
  )
}
