import { api, auth, demo, IDLE_MS, idlePhase, lockOnReturn } from '@liver-care/core'
import { Notice, Num, UnlockForm, useMe } from '@liver-care/ui'
import { router } from 'expo-router'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AppState, BackHandler, Keyboard, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { YStack } from 'tamagui'
import { reauth, me as touchServer } from './api/auth'
import { ApiError } from './api/client'
import { REAL_API } from './api/mode'
import { backgroundStore } from './api/tokens'
import { Page } from './Page'
import { PUSH } from './push'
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
// Outside the component: touches come from the whole app, and native modals must know about the lock.
const last = { current: Date.now() }
const lock = { on: false, subs: new Set<() => void>() }
const publishLock = (on: boolean) => {
  lock.on = on
  for (const f of lock.subs) f()
}
/** True while the lock shows. A native Modal draws above every view, the lock too: it must hide itself. */
export const useStaffLocked = () =>
  useSyncExternalStore(
    (f) => {
      lock.subs.add(f)
      return () => void lock.subs.delete(f)
    },
    () => lock.on,
    () => false,
  )
/** Root layout: every touch counts as the staff member's activity, except on the lock itself. */
export const noteTouch = () => {
  if (lock.on || auth.get()?.kind !== 'staff') return
  last.current = Date.now()
  keepAlive()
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
 * Rendered by the root layout beside the screens, so the video room is covered too.
 */
export function StaffLock() {
  const me = useMe()
  const { top } = useSafeAreaInsets()
  const backgroundAt = useRef<number>(undefined)
  const [now, setNow] = useState(Date.now())
  const [locked, setLocked] = useState(startsLocked)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    last.current = Date.now()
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

  // Locked: native modals hide, the keyboard closes and Android's back button cannot move the screen below.
  useEffect(() => {
    publishLock(locked)
    if (!locked) return
    Keyboard.dismiss()
    const back = Platform.OS === 'android' && BackHandler.addEventListener('hardwareBackPress', () => true)
    return () => {
      if (back) back.remove()
      publishLock(false)
    }
  }, [locked])

  const { phase, msLeft } = idlePhase(last.current + IDLE_MS, now)
  useEffect(() => {
    if (phase === 'locked') setLocked(true)
  }, [phase])

  const unlock = async (pw: string, code: string) => {
    setBusy(true)
    setError(undefined)
    try {
      if (REAL_API) await reauth(pw, code)
      else await api.reauth(pw, code)
      last.current = Date.now()
      setLocked(false)
    } catch (e) {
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
    <>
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
        >
          {/* Page: scrolls and clears the keyboard, so "Mở khóa" stays reachable on a small phone. */}
          <Page bottomSpace={16}>
            <UnlockForm
              name={me.name}
              text={`Ứng dụng đã khóa. ${PUSH ? 'Khi đang khóa, dữ liệu không cập nhật và cảnh báo mới chỉ tới bằng thông báo của máy, nếu đã bật.' : 'Khi đang khóa, máy này KHÔNG báo cảnh báo mới và dữ liệu không cập nhật.'} Nhập lại mật khẩu và mã xác thực để tiếp tục, màn hình đang dở được giữ nguyên.`}
              error={error}
              busy={busy}
              onUnlock={unlock}
              onSignOut={async () => {
                await signOut()
                router.replace('/')
              }}
              // The hint is the mock's code; against the real API it opens nothing.
              demo={showDemo && !REAL_API ? demo : undefined}
            />
          </Page>
        </YStack>
      )}
    </>
  )
}
