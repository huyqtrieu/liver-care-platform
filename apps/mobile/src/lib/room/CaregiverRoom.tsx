import type { VideoToken } from '@liver-care/contracts'
import { videoDeniedMessage, videoWindow } from '@liver-care/core'
import { Body, Btn, EmptyState, Heading, palette, Skeleton, Surface, useQuery } from '@liver-care/ui'
import { Video } from 'lucide-react-native'
import { type ReactNode, useEffect, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, YStack } from 'tamagui'
import { appointmentDetail, videoToken } from '../api/appointments'
import { ApiError, serverClockOffset } from '../api/client'
import { videoDeviceId } from '../api/tokens'
import { Fallback, Header, leaveRoom } from './RoomParts'
import { ROOM_SUPPORTED, RoomStage } from './RoomStage'

/**
 * Caregiver video room on the real API (M4-L11; FR-1301; D-04, D-21, D-28, D-29, D-30, D-31, D-38; HZ-02, HZ-63,
 * HZ-64): header from `GET /v1/appointments/:id` (never from the token), token kept in memory only, and the
 * in-person/phone fallback on every failure. LiveKit runs in the native dev build only (`RoomStage.native.tsx`); Expo
 * web shows the fallback. No E2EE label (D-28). Wording: proposal, pending PO + khoa; sign-off CSO + khoa pending.
 */
const reasonDetails = (code?: string) => ({ details: code ? [{ path: 'reason', code }] : [] })

type Problem = { title: string; body: string }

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
  const [problem, setProblem] = useState<Problem>()
  const [busy, setBusy] = useState(false)
  // Re-reads the window on the server clock while the screen stays open (D-31).
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000)
    return () => clearInterval(t)
  }, [])

  const join = async () => {
    setBusy(true)
    setProblem(undefined)
    try {
      setToken(await videoToken(aid, { deviceId: await videoDeviceId() }))
    } catch (e) {
      // VIDEO_WINDOW_CLOSED / SCOPE_DENIED carry a reason; 404, 503 and no network get the generic text.
      setProblem(videoDeniedMessage(reasonDetails(e instanceof ApiError ? e.reason : undefined)))
    } finally {
      setBusy(false)
    }
  }

  const dropped = (title: string) => {
    setToken(undefined)
    setProblem({ title, body: 'Kết nối tới phòng khám video bị gián đoạn. Bấm "Vào lại phòng" để thử lại.' })
  }

  const shell = (children: ReactNode) => (
    <YStack flex={1} backgroundColor={palette.ink} paddingTop={top + 12} paddingBottom={bottom + 12}>
      {children}
    </YStack>
  )

  if (q.loading && !appt)
    return shell(
      <YStack paddingHorizontal={20} gap={12}>
        <Skeleton width="60%" height={22} opacity={0.3} />
        <Skeleton height={320} borderRadius={24} opacity={0.2} />
      </YStack>,
    )
  if (!appt)
    return shell(
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}>
        <Surface padding={20} gap={14}>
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
  // No server time yet → let the server answer VIDEO_WINDOW_CLOSED (D-31).
  const win = offset === null ? ({ open: true } as const) : videoWindow({ ...appt, now: Date.now() + offset })
  const closed = win.open ? undefined : videoDeniedMessage(reasonDetails(win.reason))
  const shown = problem ?? closed

  return shell(
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}>
      <Header appt={appt} />
      <Surface padding={20} gap={14}>
        {!ROOM_SUPPORTED ? (
          <YStack gap={6}>
            <Heading>Gọi video chỉ có trên app cài trên điện thoại</Heading>
            <Body>
              Trình duyệt chưa vào được phòng khám video. Mở app Ghép Gan trên điện thoại, hoặc dùng cách bên dưới.
            </Body>
          </YStack>
        ) : shown ? (
          <YStack gap={6}>
            <Heading>{shown.title}</Heading>
            <Body>{shown.body}</Body>
          </YStack>
        ) : (
          <Body>Phòng khám video đang mở. Bấm "Vào phòng" để bật camera, micro và kết nối với khoa.</Body>
        )}
        {ROOM_SUPPORTED && (
          <Btn icon={Video} disabled={busy || !!closed} onPress={join}>
            {problem ? 'Vào lại phòng' : 'Vào phòng'}
          </Btn>
        )}
        <Btn tone="quiet" onPress={leaveRoom}>
          Quay lại lịch hẹn
        </Btn>
        {(!ROOM_SUPPORTED || shown) && <Fallback />}
      </Surface>
    </ScrollView>,
  )
}
