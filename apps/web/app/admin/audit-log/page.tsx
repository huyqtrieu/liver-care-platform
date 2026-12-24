'use client'

import {
  type AuditEvent,
  type AuditGroup,
  api,
  auditGroupLabel,
  auditLabel,
  consentLabel,
  labMeta,
  linkBasisLabel,
  linkLevelLabel,
  normName,
  permLabel,
  roleLabel,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Chip,
  type Col,
  DataTable,
  EmptyState,
  Notice,
  Num,
  Pill,
  SearchField,
  Segmented,
  SkeletonList,
  Surface,
  TabBar,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { RealAuditLog } from '@/components/audit/RealAuditLog'
import { PageHead, refreshCounts, Shell } from '@/components/Shell'
import { REAL_AUTH } from '@/lib/mode'

type Event = AuditEvent & { patientName?: string; targetName?: string }
/** One screen row: a single event, or a run of record.view folded together. */
type Row = Event & { views: Event[] }
type Days = '1' | '7' | '30'

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return <Suspense>{REAL_AUTH ? <RealAuditLog /> : <AuditLog />}</Suspense>
}

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const CODE = /^G[NH]-\d{4}$/i
const GROUP_WINDOW = 15 * 60_000

/** Display only: consecutive views of one record by one person within 15 min become one row. Stored rows stay separate. */
function fold(events: Event[]): Row[] {
  const out: Row[] = []
  for (const e of events) {
    const prev = out[out.length - 1]
    const joins =
      prev &&
      e.action === 'record.view' &&
      prev.action === 'record.view' &&
      prev.actorId === e.actorId &&
      prev.patientId === e.patientId &&
      new Date(prev.at).getTime() - new Date(e.at).getTime() <= GROUP_WINDOW // rows are newest first; prev.at is the run's newest
    if (joins) prev.views.push(e)
    else out.push({ ...e, views: [e] })
  }
  return out
}
// Detail keys and values in words: the stored row keeps internal keys (never clinical values).
const detailLabel: Record<string, string> = {
  count: 'Số chỉ số',
  keys: 'Chỉ số',
  corrected: 'Đã sửa',
  dropped: 'Bỏ',
  perm: 'Quyền',
  purge: 'Xóa ảnh',
  pages: 'Số trang',
  kind: 'Loại',
  from: 'Từ',
  to: 'Sang',
  elevated: 'Nâng quyền',
  columns: 'Cột',
  rows: 'Số dòng',
  fields: 'Mục',
  days: 'Số ngày',
  basis: 'Cơ sở',
  level: 'Mức quyền',
}
const words = (s: string, map: Record<string, string | { label: string } | undefined>) =>
  s
    .split(',')
    .map((x) => {
      const m = map[x]
      return typeof m === 'string' ? m : (m?.label ?? x)
    })
    .join(', ')
function detailValue(k: string, v: string | number | boolean): string {
  if (typeof v === 'boolean') return v ? 'Có' : 'Không'
  const s = String(v)
  if (k === 'keys' || k === 'corrected' || k === 'dropped') return words(s, labMeta)
  if (k === 'perm') return words(s, permLabel)
  if (k === 'from' || k === 'to') return words(s, roleLabel)
  if (k === 'kind') return words(s, consentLabel)
  if (k === 'basis') return words(s, linkBasisLabel)
  if (k === 'level') return words(s, linkLevelLabel)
  return s
}
/** A denied row names what was attempted, so the action column does not repeat the outcome pill. */
const actionText = (r: Event) =>
  r.action === 'access.denied' && typeof r.detail?.perm === 'string'
    ? `Không đủ quyền: ${words(r.detail.perm, permLabel)}`
    : (auditLabel[r.action] ?? r.action)

const minutes = (r: Row) =>
  Math.round((new Date(r.at).getTime() - new Date(r.views[r.views.length - 1].at).getTime()) / 60_000)

function AuditLog() {
  const search = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const me = useMe()
  const review = search.get('xem-xet') === '1'
  const days = (['1', '7', '30'].includes(search.get('ngay') ?? '') ? search.get('ngay') : '7') as Days
  const groups = (search
    .get('teams')
    ?.split(',')
    .filter((g) => g in auditGroupLabel) ?? []) as AuditGroup[]
  const actorId = search.get('nguoi') ?? undefined
  const code = search.get('ho-so') ?? undefined
  const [q, setQ] = useState(code ?? '')
  const [open, setOpen] = useState<string>()
  const [more, setMore] = useState<{ busy?: boolean; error?: string }>({})

  const setParam = (k: string, v?: string) => {
    const p = new URLSearchParams(search.toString())
    if (v) p.set(k, v)
    else p.delete(k)
    const s = p.toString()
    router.replace(s ? `${path}?${s}` : path)
  }
  const onSearch = (v: string) => {
    setQ(v)
    // A full record code filters on the server; any other text narrows loaded rows by actor name.
    const c = CODE.test(v.trim()) ? v.trim().toUpperCase() : undefined
    if (c !== code) setParam('ho-so', c)
  }

  const filter = { days: Number(days) as 1 | 7 | 30, groups, actorId, patientCode: code, onlyReview: review }
  const log = useQuery(() => api.audit(filter), [days, groups.join(), actorId, code, review])
  const loadMore = async () => {
    setMore({ busy: true })
    try {
      const page = await api.audit({ ...filter, cursor: log.data!.next })
      log.setData({ ...page, rows: [...log.data!.rows, ...page.rows] })
      setMore({})
    } catch (e) {
      setMore({ error: (e as Error).message })
    }
  }

  const name = code ? '' : normName(q, false)
  const rows = fold((log.data?.rows ?? []).filter((e) => !name || normName(e.actorName, false).includes(name)))
  const canReview = me?.role === 'head'
  const actorName = actorId && log.data?.rows.find((e) => e.actorId === actorId)?.actorName

  const cols: Col<Row>[] = [
    {
      key: 'at',
      label: 'Thời gian',
      width: 108,
      hideBelow: 'md',
      render: (r) => <Num scale="small">{stamp(r.at)}</Num>,
    },
    {
      key: 'actor',
      label: 'Người thực hiện',
      flex: 1,
      render: (r) => (
        <>
          <Body small strong numberOfLines={2}>
            {r.actorName}
          </Body>
          <Caption numberOfLines={1}>{roleLabel[r.actorRole]}</Caption>
          <YStack display={{ default: 'flex', md: 'none' }}>
            <Caption>{stamp(r.at)}</Caption>
          </YStack>
        </>
      ),
    },
    {
      key: 'action',
      label: 'Hành động',
      flex: 1,
      render: (r) => (
        <>
          <Body small numberOfLines={3}>
            {r.views.length > 1
              ? `${auditLabel['record.view'] ?? 'Xem hồ sơ'} ×${r.views.length} trong ${minutes(r)} phút`
              : actionText(r)}
          </Body>
          {/* Phones drop the target and outcome columns, never the fact that access was refused. */}
          <YStack display={{ default: 'flex', md: 'none' }}>
            <Caption color={r.outcome === 'denied' ? '$danger' : '$inkMuted'}>
              {[r.patientName ?? r.patientCode ?? r.targetName, r.outcome === 'denied' ? 'Bị từ chối' : undefined]
                .filter(Boolean)
                .join(' · ')}
            </Caption>
          </YStack>
        </>
      ),
    },
    {
      key: 'target',
      label: 'Đối tượng',
      width: 128,
      hideBelow: 'md',
      // Names come back only for head; admin sees codes.
      render: (r) => (
        <Body small numberOfLines={1}>
          {r.patientName ?? r.patientCode ?? r.targetName ?? '—'}
        </Body>
      ),
    },
    {
      key: 'outcome',
      label: 'Kết quả',
      width: 96,
      hideBelow: 'md',
      render: (r) => (r.outcome === 'denied' ? <Pill tint="danger">Bị từ chối</Pill> : <Caption>Thành công</Caption>),
    },
    {
      key: 'device',
      label: 'Thiết bị',
      width: 130,
      hideBelow: 'xl',
      render: (r) => <Caption numberOfLines={1}>{r.device ?? '—'}</Caption>,
    },
  ]

  return (
    <Shell>
      <PageHead title="Nhật ký truy cập" description="Mọi lần xem, sửa, xuất và duyệt hồ sơ. Không thể sửa hay xóa." />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={14} maxWidth={1280}>
        <XStack gap={12} flexWrap="wrap" alignItems="center">
          <TabBar
            tabs={[
              { value: 'all', label: 'Tất cả' },
              { value: 'review', label: 'Cần xem xét', count: log.data?.reviewCount },
            ]}
            value={review ? 'review' : 'all'}
            onChange={(t) => setParam('xem-xet', t === 'review' ? '1' : undefined)}
          />
          <Segmented
            label="Khoảng thời gian"
            value={days}
            onChange={(d) => setParam('ngay', d === '7' ? undefined : d)}
            options={[
              { value: '1', label: 'Hôm nay' },
              { value: '7', label: '7 ngày' },
              { value: '30', label: '30 ngày' },
            ]}
          />
          <SearchField
            value={q}
            onChangeText={onSearch}
            placeholder="Người thực hiện hoặc mã hồ sơ"
            label="Lọc theo người thực hiện hoặc mã hồ sơ"
            width={300}
          />
        </XStack>
        <XStack gap={8} flexWrap="wrap" role="group" aria-label="Nhóm hành động">
          {(Object.keys(auditGroupLabel) as AuditGroup[]).map((g) => (
            <Chip
              key={g}
              selected={groups.includes(g)}
              onPress={() =>
                setParam('teams', (groups.includes(g) ? groups.filter((x) => x !== g) : [...groups, g]).join(','))
              }
            >
              {auditGroupLabel[g]}
            </Chip>
          ))}
          {actorId && (
            <Chip selected onPress={() => setParam('nguoi')}>
              {`Người thực hiện: ${actorName || actorId}`}
            </Chip>
          )}
        </XStack>

        <Surface overflow="hidden">
          {log.error ? (
            <YStack padding={16}>
              <Notice text={log.error} onRetry={log.reload} />
            </YStack>
          ) : log.loading ? (
            // Also on a filter change: stale rows from the other tab would show the review form on the wrong events.
            <SkeletonList rows={8} label="Đang tải nhật ký" />
          ) : !rows.length ? (
            <EmptyState
              title="Không có sự kiện trong khoảng thời gian này"
              body="Chọn khoảng thời gian dài hơn hoặc bỏ bớt bộ lọc."
            />
          ) : (
            <DataTable
              label="Nhật ký truy cập"
              cols={cols}
              rows={rows}
              rowKey={(r) => r.id}
              expandedKey={open}
              onRowPress={(r) => setOpen(open === r.id ? undefined : r.id)}
              expand={(r) => (
                <Detail
                  row={r}
                  reviewable={review && canReview && !r.reviewedBy}
                  onReviewed={() => {
                    setOpen(undefined)
                    log.setData({
                      ...log.data!,
                      rows: log.data!.rows.filter((e) => e.id !== r.id),
                      reviewCount: log.data!.reviewCount - 1,
                    })
                    refreshCounts()
                  }}
                />
              )}
            />
          )}
        </Surface>
        {more.error && <Notice text={more.error} onRetry={loadMore} onClose={() => setMore({})} />}
        {log.data?.next && (
          <Btn tone="secondary" alignSelf="center" onPress={loadMore} disabled={more.busy}>
            {more.busy ? 'Đang tải…' : 'Tải thêm'}
          </Btn>
        )}
      </YStack>
    </Shell>
  )
}

function Detail({ row, reviewable, onReviewed }: { row: Row; reviewable: boolean; onReviewed: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const detail = Object.entries(row.detail ?? {}).filter(([, v]) => v !== '')
  const submit = async () => {
    setBusy(true)
    setErr(undefined)
    try {
      await api.reviewEvent(row.id, note)
      onReviewed()
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <YStack gap={8} maxWidth={640}>
      {row.views.length > 1 && (
        <Caption>
          Các lần xem:{' '}
          {row.views.map((v, i) => (
            <Num key={v.id} scale="small" color="$inkMuted">
              {i ? ', ' : ''}
              {stamp(v.at)}
            </Num>
          ))}
        </Caption>
      )}
      <XStack gap={6}>
        <Caption width={110}>Lý do</Caption>
        <Body small flex={1}>
          {row.reason ?? 'Không ghi'}
        </Body>
      </XStack>
      {detail.map(([k, v]) => (
        <XStack key={k} gap={6}>
          <Caption width={110}>{detailLabel[k] ?? k}</Caption>
          <Body small flex={1}>
            {detailValue(k, v)}
          </Body>
        </XStack>
      ))}
      {row.reviewNote ? (
        <XStack gap={6}>
          <Caption width={110}>Ghi chú xem xét</Caption>
          <Body small flex={1}>
            {row.reviewNote}
          </Body>
        </XStack>
      ) : null}
      {reviewable && (
        <YStack gap={8} paddingTop={4}>
          <TextField
            label="Ghi chú xem xét"
            value={note}
            onChangeText={setNote}
            placeholder="Ví dụ: đã xác nhận với BS trực"
            error={err}
            disabled={busy}
          />
          <Btn size="sm" alignSelf="flex-start" onPress={submit} disabled={busy}>
            {busy ? 'Đang lưu…' : 'Đánh dấu đã xem xét'}
          </Btn>
        </YStack>
      )}
    </YStack>
  )
}
