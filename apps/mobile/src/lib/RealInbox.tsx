import type { NotificationDetail, NotificationKindValue } from '@liver-care/contracts'
import { fmt, inboxText } from '@liver-care/core'
import { Body, Btn, Caption, EmptyState, Notice, SkeletonList, Surface, useQuery } from '@liver-care/ui'
import { type Href, router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { YStack } from 'tamagui'
import { ApiError } from './api/client'
import { myNotifications, openNotification } from './api/notifications'
import { ListRow } from './ListRow'
import { Page } from './Page'
import { ScreenHeader } from './ScreenHeader'
import { useOnReturn } from './useOnReturn'

const GO: Record<NotificationKindValue, { label: string; href: Href }> = {
  reportSeen: { label: 'Mở báo cáo triệu chứng', href: '/patient/symptoms' },
  appointmentChanged: { label: 'Mở lịch hẹn', href: '/patient/record/appointments' },
  resultsReady: { label: 'Mở kết quả', href: '/patient/record/results' },
  documentRejected: { label: 'Mở tài liệu', href: '/patient/record/results' },
}

/** M5-L16b (FR-1208, D-26; GAP-03): the list names nobody; the record's name comes when one is opened. */
export function RealInbox() {
  const q = useQuery(
    () => myNotifications().catch(() => Promise.reject(new Error('Không tải được thông báo. Thử lại.'))),
    [],
  )
  useOnReturn(q.refresh)
  const [opened, setOpened] = useState<NotificationDetail>()
  const [error, setError] = useState<string>()
  const rows = q.data?.data ?? []

  // From a tap on a push (M5-L18): that one opens by itself, once.
  const { open: wanted } = useLocalSearchParams<{ open?: string }>()
  const shown = useRef<string>(undefined)
  useEffect(() => {
    if (!wanted || wanted === shown.current) return
    shown.current = wanted
    void open(wanted)
  })

  const open = async (id: string) => {
    setError(undefined)
    setOpened(undefined)
    try {
      setOpened(await openNotification(id))
      void q.refresh()
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 404
          ? 'Bạn không còn xem được hồ sơ của thông báo này. Có nhầm lẫn thì gọi khoa.'
          : 'Không mở được thông báo. Kiểm tra mạng rồi thử lại.',
      )
    }
  }

  return (
    <Page onRefresh={q.refresh}>
      <ScreenHeader back="Hôm nay" title="Thông báo" />
      {error && <Notice text={error} onClose={() => setError(undefined)} />}
      {q.error && q.data && <Notice text={q.error} onRetry={q.reload} />}
      <Surface overflow="hidden">
        {q.data ? (
          rows.length ? (
            rows.map((n, i) => (
              <YStack key={n.id}>
                <ListRow
                  first={i === 0}
                  title={<Body strong={!n.readAt}>{inboxText[n.kind]}</Body>}
                  sub={`${fmt.time(n.createdAt)} ${fmt.date(n.createdAt)}${n.readAt ? '' : ' · Chưa đọc'}`}
                  onPress={() => void open(n.id)}
                />
                {opened?.id === n.id && (
                  <YStack paddingHorizontal={16} paddingBottom={16} gap={8} aria-live="polite">
                    <Caption>{`Hồ sơ: ${opened.patientName}`}</Caption>
                    <Btn tone="secondary" onPress={() => router.push(GO[n.kind].href, { withAnchor: true })}>
                      {GO[n.kind].label}
                    </Btn>
                  </YStack>
                )}
              </YStack>
            ))
          ) : (
            <YStack paddingHorizontal={20}>
              <EmptyState
                title="Chưa có thông báo"
                body="Khi khoa xử lý báo cáo, đổi lịch hẹn hoặc có kết quả, thông báo hiện ở đây."
              />
            </YStack>
          )
        ) : q.error ? (
          <YStack paddingHorizontal={20}>
            <EmptyState
              title={q.error}
              body="Kiểm tra mạng rồi tải lại."
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          </YStack>
        ) : (
          <SkeletonList rows={4} label="Đang tải thông báo" />
        )}
      </Surface>
    </Page>
  )
}
