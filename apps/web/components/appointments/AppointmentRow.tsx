'use client'

import type { AppointmentResult } from '@liver-care/contracts'
import {
  type AppointmentStatusValue,
  allowedTransitions,
  appointmentStatusLabel,
  appointmentTimeVn,
  appointmentWriteError,
  grants,
  visitKindLabel,
} from '@liver-care/core'
import { Body, Btn, Caption, Notice, Num, Pill, TextField, type Tint, useMe } from '@liver-care/ui'
import { Video } from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { transitionAppointment } from '@/lib/client/appointments'
import { BffError, serverNow } from '@/lib/client/fetch'

/**
 * One appointment on the real API (M4-L8; FR-601, SRS 4.1a; D-08, D-17; HZ-66): Vietnam time, status and cancel
 * reason in words, buttons from the core state machine (the server decides again), cancel only with a reason, the
 * `version` read last. A refused write says why and reloads the list when it went stale (409, 404).
 */
const TINT: Partial<Record<AppointmentStatusValue, Tint>> = {
  choXacNhan: 'caution',
  huy: 'danger',
}

export function AppointmentRow({
  a,
  who,
  border,
  onChanged,
}: {
  a: AppointmentResult
  /** Patient line on the staff list; the record tab leaves it out. */
  who?: string
  border: boolean
  /** Reload the list; `notice` = why a write was refused when the row itself may disappear on reload. */
  onChanged: (notice?: string) => void
}) {
  const me = useMe()
  const router = useRouter()
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  // Role grant only (scope is the server's); isBooker false: staff never cancel as the booking caregiver.
  const targets = allowedTransitions({
    from: a.status,
    perms: me?.status === 'active' ? grants[me.role] : [],
    isBooker: false,
    at: a.at,
    now: serverNow() ?? Date.now(),
  })

  const tint = TINT[a.status]

  const move = async (to: 'daXacNhan' | 'hoanTat' | 'huy') => {
    setBusy(true)
    setError(undefined)
    try {
      await transitionAppointment(a.id, { to, version: a.version, ...(to === 'huy' ? { reason: reason.trim() } : {}) })
      setCancelling(false)
      onChanged()
    } catch (e) {
      const r = appointmentWriteError(e instanceof BffError ? e : {})
      if (r.reload) onChanged(r.text)
      else setError(r.text)
    } finally {
      setBusy(false)
    }
  }

  return (
    <YStack padding={16} gap={10} borderTopWidth={border ? 1 : 0} borderColor="$line">
      <XStack columnGap={16} rowGap={8} alignItems="center" flexWrap="wrap">
        <YStack
          width={{ default: '100%', md: 130 }}
          flexDirection={{ default: 'row', md: 'column' }}
          alignItems={{ default: 'baseline', md: 'stretch' }}
          columnGap={8}
          rowGap={2}
        >
          <Num scale="small" fontWeight="600">
            {appointmentTimeVn(a.at)}
          </Num>
          <Caption>{a.mode === 'video' ? 'Gọi video' : 'Tại khoa'}</Caption>
        </YStack>
        <YStack flex={1} minWidth={220} gap={2}>
          {who && <Body strong>{who}</Body>}
          <Body small>
            {visitKindLabel[a.kind]}
            {a.reason ? `: ${a.reason}` : ''}
          </Body>
          {a.with && <Caption>{a.with}</Caption>}
          {a.status === 'huy' && <Caption>Lý do hủy: {a.cancelReason ?? 'không ghi'}</Caption>}
        </YStack>
        <XStack gap={8} alignItems="center" flexWrap="wrap" flexShrink={1}>
          {/* Only what still needs someone, or fell through, gets a pill. */}
          {tint ? (
            <Pill tint={tint}>{appointmentStatusLabel[a.status]}</Pill>
          ) : (
            <Caption>{appointmentStatusLabel[a.status]}</Caption>
          )}
          {!cancelling && (
            <>
              {/* The room page checks the window on the server clock; the token request decides (M4-L10, D-31). */}
              {a.mode === 'video' && a.status === 'daXacNhan' && (
                <Btn size="sm" icon={Video} onPress={() => router.push(`/doctor/appointments/${a.id}`)}>
                  Phòng khám video
                </Btn>
              )}
              {targets.includes('daXacNhan') && (
                <Btn tone="secondary" size="sm" disabled={busy} onPress={() => move('daXacNhan')}>
                  Xác nhận
                </Btn>
              )}
              {targets.includes('hoanTat') && (
                <Btn tone="secondary" size="sm" disabled={busy} onPress={() => move('hoanTat')}>
                  Đã khám
                </Btn>
              )}
              {targets.includes('huy') && (
                <Btn tone="quiet" size="sm" disabled={busy} onPress={() => setCancelling(true)}>
                  {a.status === 'choXacNhan' ? 'Từ chối' : 'Hủy lịch'}
                </Btn>
              )}
            </>
          )}
        </XStack>
      </XStack>
      {cancelling && (
        <XStack gap={8} alignItems="flex-end" flexWrap="wrap">
          <YStack flex={1} minWidth={240}>
            <TextField
              label="Lý do hủy (bắt buộc, gia đình sẽ thấy)"
              value={reason}
              onChangeText={setReason}
              maxLength={500}
            />
          </YStack>
          <Btn tone="danger" size="sm" disabled={busy || !reason.trim()} onPress={() => move('huy')}>
            Xác nhận hủy
          </Btn>
          <Btn tone="quiet" size="sm" disabled={busy} onPress={() => setCancelling(false)}>
            Thôi
          </Btn>
        </XStack>
      )}
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
    </YStack>
  )
}
