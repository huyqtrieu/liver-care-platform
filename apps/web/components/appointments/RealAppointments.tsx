'use client'

import type { AppointmentStatus } from '@liver-care/contracts'
import { appointmentStatusLabel, vnDayRange } from '@liver-care/core'
import { Btn, Caption, EmptyState, Notice, Segmented, SkeletonList, Surface, useQuery } from '@liver-care/ui'
import { useEffect, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { staffAppointments } from '@/lib/client/appointments'
import { AppointmentRow } from './AppointmentRow'

/**
 * /doctor/appointments on the real API (M4-L8; FR-601, FR-602; D-12; HZ-66): appointments in scope, filtered by status
 * and Vietnam day, page by page; each row changes status through the API (AppointmentRow); a confirmed video row opens
 * the LiveKit room (RealRoom, M4-L10).
 */
type Status = AppointmentStatus | 'all'
type Period = 'today' | 'upcoming' | 'all'
const PAGE_SIZE = 20

const period = (p: Period) => {
  if (p === 'all') return {}
  const today = vnDayRange(Date.now())
  return p === 'today' ? today : { from: today.from }
}

export function RealAppointments() {
  const [status, setStatus] = useState<Status>('all')
  const [when, setWhen] = useState<Period>('upcoming')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string>()
  const q = useQuery(
    () =>
      staffAppointments({
        ...(status === 'all' ? {} : { status }),
        ...period(when),
        page,
        pageSize: PAGE_SIZE,
      }).catch(() => Promise.reject(new Error('Không tải được lịch hẹn. Thử lại.'))),
    [status, when, page],
  )
  const meta = q.data?.pagination
  const lastPage = Math.max(1, meta?.totalPages ?? 1)
  // The last row of the last page can leave the filter: go back instead of showing an empty page.
  const pastEnd = !!meta && meta.page > lastPage
  useEffect(() => {
    if (pastEnd) setPage(lastPage)
  }, [pastEnd, lastPage])
  const filter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v)
      setPage(1)
    }

  return (
    <Shell need="appointment:manage">
      <PageHead
        title="Lịch hẹn, khám video"
        description={meta ? `${meta.totalItems} lịch hẹn · giờ Việt Nam` : 'Đang tải lịch hẹn'}
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={32} gap={14} maxWidth={1280}>
        <XStack gap={16} flexWrap="wrap">
          <Segmented
            label="Trạng thái"
            options={[
              { value: 'all', label: 'Tất cả' },
              ...(['choXacNhan', 'daXacNhan', 'hoanTat', 'huy'] as const).map((s) => ({
                value: s,
                label: appointmentStatusLabel[s],
              })),
            ]}
            value={status}
            onChange={filter(setStatus)}
          />
          <Segmented
            label="Thời gian"
            options={[
              { value: 'today', label: 'Hôm nay' },
              { value: 'upcoming', label: 'Từ hôm nay' },
              { value: 'all', label: 'Tất cả' },
            ]}
            value={when}
            onChange={filter(setWhen)}
          />
        </XStack>

        {notice && <Notice text={notice} onClose={() => setNotice(undefined)} />}
        {/* Without any data the list says it itself, below. */}
        {q.error && q.data && <Notice text={q.error} onRetry={q.reload} />}

        <Surface overflow="hidden">
          {(q.loading && !q.data) || pastEnd ? (
            <SkeletonList rows={4} label="Đang tải lịch hẹn" />
          ) : q.error && !q.data ? (
            <EmptyState
              title="Không tải được lịch hẹn"
              body={q.error}
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          ) : !q.data?.data.length ? (
            <EmptyState
              title="Không có lịch hẹn"
              body="Đổi bộ lọc, hoặc đặt lịch trong tab Điều trị của hồ sơ người bệnh."
            />
          ) : (
            q.data.data.map((a, i) => (
              <AppointmentRow
                key={a.id}
                a={a}
                who={`${a.patient.displayName} · ${a.patient.code}`}
                border={i > 0}
                onChanged={(n) => {
                  setNotice(n)
                  q.reload()
                }}
              />
            ))
          )}
        </Surface>

        {meta && meta.totalPages > 1 && (
          <XStack gap={12} alignItems="center">
            <Btn tone="quiet" size="sm" disabled={page <= 1} onPress={() => setPage(page - 1)}>
              Trang trước
            </Btn>
            <Caption>
              Trang {meta.page}/{meta.totalPages}
            </Caption>
            <Btn tone="quiet" size="sm" disabled={page >= meta.totalPages} onPress={() => setPage(page + 1)}>
              Trang sau
            </Btn>
          </XStack>
        )}
      </YStack>
    </Shell>
  )
}
