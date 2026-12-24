import type { VideoToken } from '@liver-care/contracts'
import { type RoomEvent, roomOutcome, videoWindow } from '@liver-care/core'
import { Body, Btn, EmptyState, Heading, Notice, palette, Skeleton, Surface, useQuery } from '@liver-care/ui'
import { Video } from 'lucide-react-native'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, YStack } from 'tamagui'
import { appointmentDetail, videoToken } from '../api/appointments'
import { ApiError, serverClockOffset } from '../api/client'
import { videoDeviceId } from '../api/tokens'
import { CALL_SUPPORTED } from '../video/VideoCall'
import { Fallback, Header, leaveRoom } from './RoomParts'
import { RoomStage } from './RoomStage'

/**
 * Caregiver video room on the real API (M4-L11; FR-1301; D-04, D-21, D-28, D-29, D-30, D-31, D-38; HZ-02, HZ-63,
 * HZ-64): header from `GET /v1/appointments/:id` (never from the token), token kept in memory only, and the
 * in-person/phone fallback on every failure. The call runs in the native dev build only (`../video`); Expo
 * web shows the fallback. No E2EE label (D-28). Wording: proposal, pending PO + khoa; sign-off khoa pending.
 */
export function CaregiverRoom({ aid }: { aid: string }) {
  const { top, bottom } = useSafeAreaInsets()
  // Out of scope, missing and mock ids look the same (404, D-07).
  const q = useQuery(
    () =>
      appointmentDetail(aid).catch((e) =>
        Promise.reject(
          new Error(
            e instanceof ApiError && (e.status === 404 || e.status === 400)
              ? 'Không tìm thấy lịch hẹn, hoặc lịch không thuộc hồ sơ bạn theo dõi.'
              : 'Không tải được lịch hẹn. Kiểm tra kết nối mạng rồi thử lại.',
          ),
        ),
      ),
    [aid],
  )
  const appt = q.data
  const [token, setToken] = useState<VideoToken>()
  const [stopped, setStopped] = useState<RoomEvent>()
  const [busy, setBusy] = useState(false)
  // Re-reads the window on the server clock while the screen stays open (D-31).
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000)
    return () => clearInterval(t)
  }, [])

  const join = async () => {
    setBusy(true)
    setStopped(undefined)
    try {
      setToken(await videoToken(aid, { deviceId: await videoDeviceId() }))
    } catch (e) {
      // VIDEO_WINDOW_CLOSED / SCOPE_DENIED carry a reason; 404, 503 and no network get the generic text.
      const reason = e instanceof ApiError ? e.reason : undefined
      // The status shown here is stale (completed, cancelled): read it again so the message names the real one.
      if (reason === 'notConfirmed') await q.refresh()
      setStopped({ type: 'denied', reason })
    } finally {
      setBusy(false)
    }
  }

  const { reload } = q
  // Stable on purpose, see VideoCall.
  const dropped = useCallback(
    (e: RoomEvent) => {
      setToken(undefined)
      setStopped(e)
      // The room may be gone because the visit was completed or cancelled: show its real status.
      reload()
    },
    [reload],
  )

  const shell = (children: ReactNode) => (
    <YStack flex={1} backgroundColor={palette.ink} paddingTop={top + 12} paddingBottom={bottom + 12}>
      {children}
    </YStack>
  )

  if (q.loading && !appt)
    return shell(
      <YStack paddingHorizontal={20} gap={12}>
        <Skeleton width="60%" height={22} opacity={0.3} />
        <Skeleton height={320} borderRadius={16} opacity={0.2} />
      </YStack>,
    )
  if (!appt)
    return shell(
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}>
        <Surface padding={16} gap={12}>
          <EmptyState
            title="Không mở được phòng khám"
            body={q.error ?? 'Không tải được lịch hẹn.'}
            action={{ label: 'Quay lại', onPress: leaveRoom }}
          />
          <Fallback />
        </Surface>
      </ScrollView>,
    )

  if (token)
    return shell(
      <YStack flex={1} paddingHorizontal={20} gap={12}>
        <Header appt={appt} />
        <RoomStage token={token} onDropped={dropped} />
      </YStack>,
    )

  const offset = serverClockOffset()
  // No server time yet → only status and mode count here, the server answers VIDEO_WINDOW_CLOSED (D-31).
  const win = videoWindow({ ...appt, now: offset === null ? appt.at : Date.now() + offset })
  const closed: RoomEvent | undefined = win.open ? undefined : { type: 'denied', reason: win.reason }
  // A closed window goes first: its text explains why the button is off.
  const event = closed ?? stopped
  const shown = event && roomOutcome(event, appt.status)

  return shell(
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}>
      <Header appt={appt} />
      <Surface padding={16} gap={12}>
        {q.error && <Notice text={q.error} onRetry={q.reload} />}
        {!CALL_SUPPORTED ? (
          <YStack gap={8}>
            <Heading>Gọi video chỉ có trên app cài trên điện thoại</Heading>
            <Body>
              Trình duyệt chưa vào được phòng khám video. Mở app Ghép Gan trên điện thoại, hoặc dùng cách bên dưới.
            </Body>
          </YStack>
        ) : shown && !shown.stay ? (
          <YStack gap={8}>
            <Heading>{shown.title}</Heading>
            <Body>{shown.body}</Body>
          </YStack>
        ) : (
          <Body>Phòng khám video đang mở. Bấm "Vào phòng" để bật camera, micro và kết nối với khoa.</Body>
        )}
        {CALL_SUPPORTED && (
          <Btn icon={Video} disabled={busy || !!closed} onPress={join}>
            {stopped ? 'Vào lại phòng' : 'Vào phòng'}
          </Btn>
        )}
        <Btn tone="quiet" onPress={leaveRoom}>
          Quay lại lịch hẹn
        </Btn>
        {(!CALL_SUPPORTED || shown) && <Fallback />}
      </Surface>
    </ScrollView>,
  )
}
