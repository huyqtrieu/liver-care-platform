'use client'

import { api, authPolicy, demo, fmt } from '@liver-care/core'
import { Avatar, Body, Btn, Caption, Notice, Num, Surface, TextField, useMe } from '@liver-care/ui'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { fromEvent, interval, merge } from 'rxjs'
import { YStack } from 'tamagui'
import { signOut } from '@/lib/demoSession'
import { REAL_AUTH } from '@/lib/mode'

const MIN = 60_000
const showDemo = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO === '1'
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * Idle warning, re-auth overlay and the absolute session limit (spec §5.4).
 * Renders beside the page, never around it, so drafts in notes, approvals and messages stay mounted.
 * [backend] the server enforces idle and absolute expiry; this is only the client-side courtesy.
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
    const sub = merge(...events.map((e) => fromEvent(window, e, { passive: true }))).subscribe(
      () => (last.current = Date.now()),
    )
    sub.add(interval(1000).subscribe(() => setNow(Date.now())))
    return () => sub.unsubscribe()
  }, [])

  const idle = now - last.current
  useEffect(() => {
    if (!locked && idle >= authPolicy.staffIdleMin * MIN) {
      // Real sign-in (M2-L4): the server ends an idle session, so sign in again; reauth on the web comes with M2-L9.
      if (REAL_AUTH) return void signOut(router, 'expired')
      sessionStorage.setItem('gan_locked', '1')
      setLocked(true)
    }
  }, [idle, locked, router])

  // While locked, everything but the lock dialog is inert: out of focus order and the a11y tree.
  // The page stays mounted underneath so drafts survive the unlock.
  useEffect(() => {
    if (!locked) return
    const others: HTMLElement[] = []
    for (let el = document.getElementById('gan-lock'); el?.parentElement; el = el.parentElement)
      for (const sib of el.parentElement.children)
        if (sib !== el && sib instanceof HTMLElement && !sib.inert) others.push(sib)
    others.forEach((el) => (el.inert = true))
    return () => others.forEach((el) => (el.inert = false))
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
      await api.reauth(pw, code)
      sessionStorage.removeItem('gan_locked')
      last.current = Date.now()
      setLocked(false)
      setPw('')
      setCode('')
    } catch (e) {
      setError((e as Error).message)
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  if (!me) return null
  const warnIdle = !locked && idle >= authPolicy.staffIdleWarnMin * MIN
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
                    {mmss(authPolicy.staffIdleMin * MIN - idle)}
                  </Num>{' '}
                  do không thao tác
                </>
              }
              action={{ label: 'Tiếp tục làm việc', onPress: () => ((last.current = Date.now()), setNow(Date.now())) }}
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
                Phiên đã khóa do không thao tác. Nhập lại mật khẩu và mã xác thực để tiếp tục.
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
