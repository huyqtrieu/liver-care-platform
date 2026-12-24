'use client'

import { api, can } from '@liver-care/core'
import { Btn, Caption, Disclosure, EmptyState, Notice, Num, Segmented, Surface, TextField, useMe } from '@liver-care/ui'
import { ShieldAlert } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { YStack } from 'tamagui'

const PRESETS = ['Cấp cứu', 'Trực thay', 'Hội chẩn', 'Khác'] as const
const MIN = 15

/**
 * 403 state of a record outside the user's teams, with the break-glass form (spec §4.3).
 * Pessimistic: the record opens only after the grant is saved. The api re-checks the permission
 * and the reason length; [backend] must do the same and log `access.breakGlass` for later review.
 */
export function BreakGlass({ pid, onOpened }: { pid: string; onOpened: () => void }) {
  const me = useMe()
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>('Cấp cứu')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const short = reason.trim().length < MIN

  async function open() {
    setBusy(true)
    setError(undefined)
    try {
      await api.breakGlass(pid, preset, reason)
      onOpened()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Surface maxWidth={640}>
      <EmptyState
        icon={ShieldAlert}
        title="Người bệnh không thuộc nhóm của bạn"
        body="Chỉ mở khi cần cấp cứu, trực thay hoặc hội chẩn. Mọi thao tác được ghi lại."
      />
      {can(me, 'access:breakGlass') && (
        <YStack borderTopWidth={1} borderColor="$line" paddingHorizontal={16} paddingVertical={8}>
          <Disclosure label="Truy cập khẩn cấp">
            <YStack gap={12} paddingTop={4}>
              <Segmented
                label="Tình huống"
                options={PRESETS.map((p) => ({ value: p, label: p }))}
                value={preset}
                onChange={setPreset}
              />
              <TextField
                label="Lý do"
                value={reason}
                onChangeText={setReason}
                multiline
                placeholder="Ví dụ: người bệnh vào cấp cứu đêm, bác sĩ phụ trách vắng"
                error={reason && short ? `Cần ít nhất ${MIN} ký tự.` : undefined}
              />
              {/* Wording proposed in M2-BRD L13, pending PO + legal: the reason is read later by the head and admin. */}
              <Caption>Không ghi chi tiết bệnh (triệu chứng, kết quả xét nghiệm) vào lý do.</Caption>
              {error && <Notice text={error} onClose={() => setError(undefined)} />}
              <Btn alignSelf="flex-start" disabled={short || busy} onPress={open}>
                {busy ? 'Đang mở…' : 'Mở hồ sơ'}
              </Btn>
            </YStack>
          </Disclosure>
        </YStack>
      )}
    </Surface>
  )
}

/** Countdown for an active break-glass grant on this record; ticks each minute. `onEnded` fires when it runs out. */
export function BreakGlassNotice({ pid, onEnded }: { pid: string; onEnded?: () => void }) {
  const me = useMe()
  // The interval only re-renders; the clock is read fresh so a grant made after mount shows 4:00, not 4:01.
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(t)
  }, [])
  const now = Date.now()
  // A revoked grant gives nothing, as in can() (FR-1007).
  const g = me?.grants.find((x) => x.patientId === pid && !x.revokedAt && new Date(x.expiresAt).getTime() > now)
  const had = useRef(false)
  const [ending, setEnding] = useState<{ busy?: boolean; error?: string }>({})
  useEffect(() => {
    // The grant just expired or was revoked: let the page reload, so the record gives way to the break-glass screen.
    if (had.current && !g) onEnded?.()
    had.current = !!g
  })
  if (!g) return null
  // GAP-22: end it as soon as the work is done, rather than leave the record open until the 4 h run out.
  const end = async () => {
    setEnding({ busy: true })
    try {
      await api.endBreakGlass(g.id)
      setEnding({})
    } catch (e) {
      setEnding({ error: (e as Error).message })
    }
  }
  const min = Math.ceil((new Date(g.expiresAt).getTime() - now) / 60_000)
  // Words, not H:MM: "4:00" read as four minutes for a four-hour grant.
  const left = min >= 60 ? `${Math.floor(min / 60)} giờ ${String(min % 60).padStart(2, '0')} phút` : `${min} phút`
  return (
    <Notice
      tone="caution"
      text={
        <>
          Bạn đang truy cập khẩn cấp, còn{' '}
          <Num scale="small" color="$caution">
            {left}
          </Num>
          . Mọi thao tác được ghi lại.
          {ending.error ? ` ${ending.error}` : ''}
        </>
      }
      action={{ label: ending.busy ? 'Đang kết thúc…' : 'Kết thúc truy cập khẩn cấp', onPress: end }}
    />
  )
}
