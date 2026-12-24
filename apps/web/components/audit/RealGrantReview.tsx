'use client'

import type { GrantReview } from '@liver-care/contracts'
import { hasPerm } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  type Col,
  DataTable,
  EmptyState,
  Notice,
  Num,
  Pill,
  Segmented,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { type ReactNode, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { BffError } from '@/lib/client/fetch'
import { grantReviews, reviewGrant } from '@/lib/client/grants'

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const state = (g: GrantReview) =>
  g.revokedAt
    ? `Kết thúc sớm ${stamp(g.revokedAt)}`
    : new Date(g.expiresAt).getTime() > Date.now()
      ? `Đang hiệu lực, tới ${stamp(g.expiresAt)}`
      : `Hết hạn ${stamp(g.expiresAt)}`

/**
 * Break-glass review on the real API (M2-L13, FR-1007): reason, who, record code, never record data. Overdue = not
 * reviewed within 72 h (proposal, OQ-045). Head records the review (`access:review`); admin reads only.
 */
export function RealGrantReview({ tabs }: { tabs: ReactNode }) {
  const me = useMe()
  const canReview = hasPerm(me, 'access:review')
  const [pending, setPending] = useState(true)
  const [open, setOpen] = useState<string>()
  const [more, setMore] = useState<{ busy?: boolean; error?: string }>({})
  const failed = () => new Error('Không tải được danh sách truy cập khẩn cấp. Thử lại.')
  const list = useQuery(() => grantReviews({ pending }).catch(() => Promise.reject(failed())), [pending])
  const loadMore = async () => {
    const page = list.data
    if (!page?.nextCursor) return
    setMore({ busy: true })
    try {
      const next = await grantReviews({ pending, cursor: page.nextCursor })
      list.setData({ data: [...page.data, ...next.data], nextCursor: next.nextCursor })
      setMore({})
    } catch {
      setMore({ error: failed().message })
    }
  }
  const reviewed = (g: GrantReview) => {
    setOpen(undefined)
    const page = list.data
    if (!page) return
    list.setData({
      ...page,
      data: pending ? page.data.filter((x) => x.id !== g.id) : page.data.map((x) => (x.id === g.id ? g : x)),
    })
  }

  const cols: Col<GrantReview>[] = [
    {
      key: 'at',
      label: 'Mở lúc',
      width: 96,
      hideBelow: 'md',
      render: (g) => <Num scale="small">{stamp(g.grantedAt)}</Num>,
    },
    {
      key: 'staff',
      label: 'Người mở',
      flex: 1,
      render: (g) => (
        <>
          <Body small strong numberOfLines={1}>
            {g.staff.name ?? 'Không rõ tên'}
          </Body>
          <YStack display={{ default: 'flex', md: 'none' }}>
            <Caption>
              {g.patientCode ?? '—'} · {stamp(g.grantedAt)}
            </Caption>
          </YStack>
        </>
      ),
    },
    {
      key: 'code',
      label: 'Hồ sơ',
      width: 88,
      hideBelow: 'md',
      render: (g) => <Body small>{g.patientCode ?? '—'}</Body>,
    },
    {
      key: 'reason',
      label: 'Lý do',
      flex: 1.6,
      hideBelow: 'md',
      render: (g) => <Caption numberOfLines={2}>{g.reason}</Caption>,
    },
    {
      key: 'review',
      label: 'Rà soát',
      width: 152,
      render: (g) =>
        g.reviewedAt ? (
          <Caption numberOfLines={2}>
            {g.reviewer?.name ?? 'Đã rà soát'} · {stamp(g.reviewedAt)}
          </Caption>
        ) : g.overdue ? (
          <Pill tint="caution">Quá hạn rà soát</Pill>
        ) : (
          <Pill>Chưa rà soát</Pill>
        ),
    },
  ]

  return (
    <>
      <XStack gap={12} flexWrap="wrap" alignItems="center">
        {tabs}
        <Segmented
          label="Hiển thị"
          value={pending ? 'pending' : 'all'}
          onChange={(v) => setPending(v === 'pending')}
          options={[
            { value: 'pending', label: 'Chưa rà soát' },
            { value: 'all', label: 'Tất cả' },
          ]}
        />
        <Caption>Quá 72 giờ chưa rà soát được đánh dấu (giá trị đề xuất, chờ khoa)</Caption>
      </XStack>
      <Surface overflow="hidden">
        {list.error ? (
          <YStack padding={16}>
            <Notice text={list.error} onRetry={list.reload} />
          </YStack>
        ) : list.loading ? (
          <SkeletonList rows={5} label="Đang tải các lượt truy cập khẩn cấp" />
        ) : !list.data?.data.length ? (
          <EmptyState
            title={pending ? 'Không còn lượt nào chờ rà soát' : 'Chưa có lượt truy cập khẩn cấp'}
            body="Mỗi lần nhân viên mở hồ sơ ngoài nhóm sẽ hiện ở đây để trưởng khoa rà soát."
          />
        ) : (
          <DataTable
            label="Các lượt truy cập khẩn cấp"
            cols={cols}
            rows={list.data.data}
            rowKey={(g) => g.id}
            expandedKey={open}
            onRowPress={(g) => setOpen(open === g.id ? undefined : g.id)}
            expand={(g) => <Detail grant={g} reviewable={canReview && !g.reviewedAt} onReviewed={reviewed} />}
          />
        )}
      </Surface>
      {more.error && <Notice text={more.error} onRetry={loadMore} onClose={() => setMore({})} />}
      {list.data?.nextCursor && (
        <Btn tone="secondary" alignSelf="center" onPress={loadMore} disabled={more.busy}>
          {more.busy ? 'Đang tải…' : 'Tải thêm'}
        </Btn>
      )}
    </>
  )
}

function Detail({
  grant: g,
  reviewable,
  onReviewed,
}: {
  grant: GrantReview
  reviewable: boolean
  onReviewed: (g: GrantReview) => void
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const submit = async () => {
    setBusy(true)
    setErr(undefined)
    try {
      onReviewed(await reviewGrant(g.id, note))
    } catch (e) {
      setErr(
        e instanceof BffError && e.status === 409
          ? 'Lượt này đã được rà soát. Tải lại danh sách.'
          : 'Không lưu được. Thử lại.',
      )
      setBusy(false)
    }
  }
  const line = (label: string, value: string) => (
    <XStack gap={6}>
      <Caption width={110}>{label}</Caption>
      <Body small flex={1}>
        {value}
      </Body>
    </XStack>
  )
  return (
    <YStack gap={8} maxWidth={640}>
      {line('Lý do', g.reason)}
      {line('Trạng thái', state(g))}
      {g.reviewNote ? line('Ghi chú rà soát', g.reviewNote) : null}
      {reviewable && (
        <YStack gap={8} paddingTop={4}>
          <TextField
            label="Ghi chú rà soát (không bắt buộc)"
            value={note}
            onChangeText={setNote}
            placeholder="Ví dụ: đã xác nhận với BS trực"
            error={err}
            disabled={busy}
          />
          <Btn size="sm" alignSelf="flex-start" onPress={submit} disabled={busy}>
            {busy ? 'Đang lưu…' : 'Ghi nhận đã rà soát'}
          </Btn>
        </YStack>
      )}
    </YStack>
  )
}
