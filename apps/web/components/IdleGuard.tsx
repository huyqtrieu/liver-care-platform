'use client'

import { api, authPolicy, demo, fmt, IDLE_MS, idlePhase } from '@liver-care/core'
import { Avatar, Body, Btn, Caption, Notice, Num, Surface, TextField, useMe } from '@liver-care/ui'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { fromEvent, interval, merge } from 'rxjs'
import { YStack } from 'tamagui'
import { reauth } from '@/lib/client/auth'
import { BffError } from '@/lib/client/fetch'
import { idleClock } from '@/lib/client/idle'
import { getMe } from '@/lib/client/me'
import { signOut } from '@/lib/demoSession'
import { REAL_AUTH } from '@/lib/mode'

const MIN = 60_000
const showDemo = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO === '1'
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Real mode: at most one keep-alive request a minute while the person is using the screen.
const PING_MS = 60_000
let lastPing = 0
// Real mode: screens still run on the mock (GAP-28), so using them sends no request; a throttled interactive
// `GET /api/me` stands in for the person's activity. A screen only polling sends nothing and locks at 15 min.
const keepAlive = (force = false) => {
  if (!REAL_AUTH || idleClock.isLocked() || (!force && Date.now() - lastPing < PING_MS)) return
  lastPing = Date.now()
  void getMe().catch(() => undefined)
}

/**
 * Idle warning, re-auth overlay and the absolute session limit (spec §5.4).
 * Renders beside the page, never around it, so drafts in notes, approvals and messages stay mounted.
 * Mock: local clock only. Real sign-in (M2-L9, FR-1009): the server decides; the deadline comes from token responses
 * and interactive requests (`idleClock`), a 401 `idle` locks at once, and reauth continues the same session.
 */
export function IdleGuard({ inset = 24 }: { inset?: number }) {
  const me = useMe()
  const router = useRouter()
  const last = useRef(Date.now())
  const [now, setNow] = useState(() => Date.now())
  // Sticky across reloads of this tab, so a refresh does not skip the lock. [mock] sessionStorage.
  const [locked, setLocked] = useState(false)
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (sessionStorage.getItem('gan_locked')) setLocked(true)
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const
    const sub = merge(...events.map((e) => fromEvent(window, e, { passive: true }))).subscribe(() => {
      last.current = Date.now()
      keepAlive()
    })
    sub.add(interval(1000).subscribe(() => setNow(Date.now())))
    const off = idleClock.subscribe(() => setNow(Date.now()))
    return () => {
      sub.unsubscribe()
      off()
    }
  }, [])

  // Real mode: time left from the server's deadline (unknown until the first response: count as fresh).
  const deadline = REAL_AUTH ? idleClock.expiresAt() || now + IDLE_MS : last.current + IDLE_MS
  const { phase, msLeft } = idlePhase(deadline, now)
  // The API said `idle` (401) before the local clock did.
  const serverLocked = REAL_AUTH && idleClock.isLocked()
  useEffect(() => {
    if (!locked && (phase === 'locked' || serverLocked)) {
      sessionStorage.setItem('gan_locked', '1')
      setLocked(true)
    }
  }, [phase, locked, serverLocked])

  // While locked, everything but the lock dialog is inert: out of focus order and the a11y tree.
  // The page stays mounted underneath so drafts survive the unlock.
  useEffect(() => {
    if (!locked) return
    const others: HTMLElement[] = []
    for (let el = document.getElementById('gan-lock'); el?.parentElement; el = el.parentElement)
      for (const sib of el.parentElement.children)
        if (sib !== el && sib instanceof HTMLElement && !sib.inert) others.push(sib)
    for (const el of others) el.inert = true
    return () => {
      for (const el of others) el.inert = false
    }
  }, [locked])

  const since = Number(typeof window === 'undefined' ? 0 : sessionStorage.getItem('gan_since'))
  const end = since ? since + authPolicy.staffMaxHours * 60 * MIN : 0
  useEffect(() => {
    if (end && now >= end) void signOut(router, 'expired')
  }, [end, now, router])

  const unlock = async () => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      if (REAL_AUTH) idleClock.set((await reauth({ password: pw, code })).idleExpiresAt)
      else await api.reauth(pw, code)
      sessionStorage.removeItem('gan_locked')
      last.current = Date.now()
      setLocked(false)
      setPw('')
      setCode('')
    } catch (e) {
      setCode('')
      if (!(e instanceof BffError)) return setError((e as Error).message)
      // Past the 12 h cap the session is gone: sign in again. Otherwise one message for a wrong password or code.
      if (e.reason === 'sessionMax') return void signOut(router, 'expired')
      setError(
        e.code === 'SERVICE_UNAVAILABLE'
          ? 'Không kết nối được máy chủ. Thử lại sau ít phút.'
          : `Mật khẩu hoặc mã xác thực không đúng. Sai ${authPolicy.failLock} lần liên tiếp thì phiên kết thúc và cần đăng nhập lại.`,
      )
    } finally {
      setBusy(false)
    }
  }

  if (!me) return null
  const warnIdle = !locked && phase === 'warning'
  const warnEnd = !!end && now >= end - 10 * MIN

  return (
    <>
      {(warnIdle || warnEnd) && (
        <YStack
          paddingLeft={{ default: 12, md: 24 }}
          paddingRight={{ default: 12, md: 24, xl: inset }}
          paddingTop={12}
          gap={8}
        >
          {warnIdle && (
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
                label: 'Tiếp tục làm việc',
                onPress: () => {
                  last.current = Date.now()
                  keepAlive(true)
                  setNow(Date.now())
                },
              }}
            />
          )}
          {warnEnd && (
            <Notice
              tone="caution"
              text={
                <>
                  Phiên làm việc kết thúc lúc{' '}
                  <Num scale="small" color="$caution">
                    {fmt.time(new Date(end).toISOString())}
                  </Num>
                  . Hãy lưu công việc đang dở.
                </>
              }
            />
          )}
        </YStack>
      )}
      {locked && (
        <YStack
          id="gan-lock"
          role="dialog"
          aria-modal
          aria-label="Phiên đã khóa"
          position={'fixed' as never}
          top={0}
          left={0}
          right={0}
          bottom={0}
          zIndex={100}
          backgroundColor="$paper"
          alignItems="center"
          justifyContent="center"
          padding={16}
        >
          <Surface width="100%" maxWidth={380} padding={24} gap={14}>
            <YStack alignItems="center" gap={6}>
              <Avatar name={me.name} size={48} />
              <Body strong>{me.name}</Body>
              <Caption textAlign="center">
                Phiên đã khóa do không thao tác. Dữ liệu trên màn hình không cập nhật cho tới khi mở khóa. Nhập lại mật
                khẩu và mã xác thực để tiếp tục, trang và nội dung đang soạn được giữ nguyên.
              </Caption>
            </YStack>
            {error && <Notice text={error} />}
            <TextField
              label="Mật khẩu"
              value={pw}
              onChangeText={setPw}
              secure
              autoComplete="current-password"
              onSubmit={unlock}
            />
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
            <Btn tone="quiet" size="sm" alignSelf="center" onPress={() => signOut(router)}>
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
    </>
  )
}
