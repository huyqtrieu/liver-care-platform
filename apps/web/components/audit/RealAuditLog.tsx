'use client'

import type { AuditCategory, AuditEventRow } from '@liver-care/contracts'
import { auditLabel, fmt, type Role, roleLabel } from '@liver-care/core'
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
  Segmented,
  SkeletonList,
  Surface,
  TabBar,
  useQuery,
} from '@liver-care/ui'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { type AuditFilter, auditEvents } from '@/lib/client/audit'
import { RealGrantReview } from './RealGrantReview'

/**
 * /admin/audit-log on the real API (M2-L12, FR-904): category, outcome and period filters, cursor paging. The
 * "Truy cập khẩn cấp" tab (`?xem-xet=1`) is the break-glass review of M2-L13 (FR-1007). The mock page keeps the
 * people/record filters.
 */
const CATEGORY: Record<AuditCategory, string> = {
  auth: 'Đăng nhập',
  view: 'Xem hồ sơ',
  edit: 'Chỉnh sửa',
  document: 'Tài liệu',
  export: 'Xuất dữ liệu',
  admin: 'Quản trị',
  alert: 'Cảnh báo',
  access: 'Phân quyền, truy cập khẩn cấp',
}
// Actions the API writes today; anything newer shows its code until it gets a label.
const ACTION: Record<string, string> = {
  'auth.login': 'Đăng nhập (mật khẩu)',
  'auth.mfa': 'Xác thực hai bước',
  'auth.refresh': 'Làm mới phiên',
  'auth.refreshReuse': 'Dùng lại phiên đã thay',
  'auth.reauth': 'Xác thực lại sau khi khóa',
  'auth.pushRegister': 'Đăng ký thiết bị nhận thông báo',
  'notification.open': 'Mở thông báo',
  'auth.logout': 'Đăng xuất',
  'auth.autoLock': 'Tự khóa tài khoản',
  'admin.staffUnlock': 'Mở khóa tài khoản',
  'audit.view': 'Xem nhật ký',
  'record.list': 'Xem danh sách người bệnh',
  'record.read': 'Xem hồ sơ',
  'access.denied': 'Không đủ quyền',
  'access.breakGlass': 'Truy cập khẩn cấp',
  'access.breakGlassRevoked': 'Kết thúc truy cập khẩn cấp sớm',
  'access.onCall': 'Cấp quyền trực theo cảnh báo',
  'access.onCallEnded': 'Hết quyền trực theo cảnh báo',
  'access.breakGlassReviewed': 'Rà soát truy cập khẩn cấp',
  'access.grantsView': 'Xem các lượt truy cập khẩn cấp',
  'auth.hardLock': 'Khóa cứng, chờ quản trị mở',
  'auth.sessionEnded': 'Phiên kết thúc',
  'admin.staffInvite': 'Mời nhân sự',
  'admin.staffResendLink': 'Gửi lại link cho nhân sự',
  'admin.staffActivate': 'Kích hoạt tài khoản',
  'admin.staffApprove': 'Duyệt đề nghị nhân sự',
  'admin.staffReject': 'Từ chối đề nghị nhân sự',
  'admin.staffRoleChange': 'Đổi vai trò',
  'admin.staffStatus': 'Đổi trạng thái tài khoản',
  'admin.staffTeamsRequest': 'Đề nghị gán nhóm',
  'admin.staffMfaResetRequest': 'Đề nghị đặt lại xác thực 2 bước',
  'admin.staffMfaReenrol': 'Cài lại xác thực 2 bước',
  'access.applyStaffTeams': 'Áp dụng nhóm điều trị mới',
  'patient.create': 'Tạo hồ sơ người bệnh',
  'patient.import': 'Nhập danh sách người bệnh',
  'patient.assignTeam': 'Chuyển nhóm người bệnh',
  'report.uncoveredPatients': 'Xem người bệnh chưa có nhóm phụ trách',
  'consent.give': 'Ghi nhận đồng ý',
  'document.list': 'Xem danh sách tài liệu',
  'document.view': 'Mở tài liệu',
  'document.scan': 'Quét virus tài liệu',
  'document.rescan': 'Quét virus lại',
  'document.extractRequest': 'Yêu cầu AI đọc',
  'document.extract': 'AI đọc tài liệu',
  'document.extractionView': 'Xem kết quả AI đọc',
  'document.review': 'Duyệt kết quả AI đọc',
  'document.aiWithdrawal': 'Hủy kết quả AI do rút đồng ý',
  'lab.list': 'Xem xét nghiệm',
  'lab.pendingList': 'Xem xét nghiệm chờ duyệt',
  'lab.manualEntry': 'Nhập xét nghiệm thủ công',
  'lab.approve': 'Duyệt xét nghiệm nhập tay',
  'appointment.list': 'Xem danh sách lịch hẹn',
  'appointment.read': 'Xem lịch hẹn',
  'appointment.create': 'Tạo lịch hẹn',
  'appointment.transition': 'Đổi trạng thái lịch hẹn',
  'appointment.videoToken': 'Xin vào phòng khám video',
  'video.participantJoined': 'Vào phòng khám video',
  'video.participantLeft': 'Rời phòng khám video',
  'video.roomCloseFailed': 'Không đóng được phòng khám video',
}
const DAYS = { '1': 1, '7': 7, '30': 30 } as const
type Days = keyof typeof DAYS
const detailText = (d: AuditEventRow['detail']) =>
  [d?.fields?.length ? `Mục: ${d.fields.join(', ')}` : '', d?.count !== undefined ? `Số lượng: ${d.count}` : '']
    .filter(Boolean)
    .join(' · ') || '—'
const actionText = (r: AuditEventRow) => ACTION[r.action] ?? auditLabel[r.action] ?? r.action
const actorText = (r: AuditEventRow) => r.actor.name ?? (r.actor.kind === 'system' ? 'Hệ thống' : 'Không rõ tên')

export function RealAuditLog() {
  const search = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const review = search.get('xem-xet') === '1'
  const tabs = (
    <TabBar
      tabs={[
        { value: 'all', label: 'Tất cả' },
        { value: 'review', label: 'Truy cập khẩn cấp' },
      ]}
      value={review ? 'review' : 'all'}
      // Each tab keeps no filter of the other: the URL holds only `xem-xet`.
      onChange={(t) => router.replace(t === 'review' ? `${path}?xem-xet=1` : path)}
    />
  )
  return (
    <Shell need="audit:read">
      <PageHead
        title="Nhật ký truy cập"
        description="Mọi lần đăng nhập, xem, sửa và phân quyền. Không thể sửa hay xóa."
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={12} maxWidth={1280}>
        {review ? <RealGrantReview tabs={tabs} /> : <Events tabs={tabs} />}
      </YStack>
    </Shell>
  )
}

function Events({ tabs }: { tabs: ReactNode }) {
  const search = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const ngay = search.get('ngay')
  const days: Days = ngay && ngay in DAYS ? (ngay as Days) : '7'
  const categories = (search.get('nhom')?.split(',') ?? []).filter((c): c is AuditCategory => c in CATEGORY)
  const outcomeParam = search.get('ket-qua')
  const outcome = outcomeParam === 'ok' || outcomeParam === 'denied' ? outcomeParam : undefined
  const [more, setMore] = useState<{ busy?: boolean; error?: string }>({})

  const setParam = (k: string, v?: string) => {
    const p = new URLSearchParams(search.toString())
    if (v) p.set(k, v)
    else p.delete(k)
    const s = p.toString()
    router.replace(s ? `${path}?${s}` : path)
  }
  // The period starts when the filter changes, so "Tải thêm" pages stay inside the same window.
  const [since] = useState(() => ({ at: Date.now() }))
  const filter: AuditFilter = {
    categories,
    outcome,
    since: new Date(since.at - DAYS[days] * 86_400_000).toISOString(),
  }
  const failed = () => new Error('Không tải được nhật ký. Thử lại.')
  const log = useQuery(
    () => auditEvents(filter).catch(() => Promise.reject(failed())),
    [days, categories.join(), outcome],
  )
  const loadMore = async () => {
    const page = log.data
    if (!page?.nextCursor) return
    setMore({ busy: true })
    try {
      const next = await auditEvents({ ...filter, cursor: page.nextCursor })
      log.setData({ data: [...page.data, ...next.data], nextCursor: next.nextCursor })
      setMore({})
    } catch {
      setMore({ error: failed().message })
    }
  }

  const cols: Col<AuditEventRow>[] = [
    {
      key: 'at',
      label: 'Thời gian',
      width: 108,
      hideBelow: 'md',
      render: (r) => <Num scale="small">{fmt.stamp(r.at, true)}</Num>,
    },
    {
      key: 'actor',
      label: 'Người thực hiện',
      flex: 1,
      render: (r) => (
        <>
          <Body small strong numberOfLines={2}>
            {actorText(r)}
          </Body>
          {r.actor.role && <Caption numberOfLines={1}>{roleLabel[r.actor.role as Role] ?? r.actor.role}</Caption>}
          <YStack display={{ default: 'flex', md: 'none' }}>
            <Caption>{fmt.stamp(r.at, true)}</Caption>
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
          <Body small numberOfLines={2}>
            {actionText(r)}
          </Body>
          {!actionText(r).startsWith(CATEGORY[r.category]) && (
            <Caption numberOfLines={2}>{CATEGORY[r.category]}</Caption>
          )}
          {/* Phones drop the record and outcome columns, never the fact that access was refused. */}
          <YStack display={{ default: 'flex', md: 'none' }}>
            <Caption color={r.outcome === 'denied' ? '$danger' : '$inkMuted'}>
              {[r.patientCode, r.outcome === 'denied' ? 'Bị từ chối' : undefined].filter(Boolean).join(' · ')}
            </Caption>
          </YStack>
        </>
      ),
    },
    {
      key: 'target',
      label: 'Hồ sơ',
      width: 110,
      hideBelow: 'md',
      render: (r) => (
        <Body small numberOfLines={1}>
          {r.patientCode ?? '—'}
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
      key: 'detail',
      label: 'Chi tiết',
      width: 200,
      hideBelow: 'xl',
      render: (r) => <Caption numberOfLines={2}>{detailText(r.detail)}</Caption>,
    },
  ]

  return (
    <>
      <XStack gap={12} flexWrap="wrap" alignItems="center">
        {tabs}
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
        <Segmented
          label="Kết quả"
          value={outcome ?? 'all'}
          onChange={(o) => setParam('ket-qua', o === 'all' ? undefined : o)}
          options={[
            { value: 'all', label: 'Mọi kết quả' },
            { value: 'ok', label: 'Thành công' },
            { value: 'denied', label: 'Bị từ chối' },
          ]}
        />
      </XStack>
      <XStack gap={8} flexWrap="wrap" role="group" aria-label="Nhóm hành động">
        {(Object.keys(CATEGORY) as AuditCategory[]).map((c) => (
          <Chip
            key={c}
            selected={categories.includes(c)}
            onPress={() =>
              setParam(
                'nhom',
                (categories.includes(c) ? categories.filter((x) => x !== c) : [...categories, c]).join(','),
              )
            }
          >
            {CATEGORY[c]}
          </Chip>
        ))}
      </XStack>

      <Surface overflow="hidden">
        {log.error ? (
          <YStack padding={16}>
            <Notice text={log.error} onRetry={log.reload} />
          </YStack>
        ) : log.loading ? (
          <SkeletonList rows={8} label="Đang tải nhật ký" />
        ) : !log.data?.data.length ? (
          <EmptyState
            title="Không có sự kiện trong khoảng thời gian này"
            body="Chọn khoảng thời gian dài hơn hoặc bỏ bớt bộ lọc."
          />
        ) : (
          <DataTable label="Nhật ký truy cập" cols={cols} rows={log.data.data} rowKey={(r) => r.id} />
        )}
      </Surface>
      {more.error && <Notice text={more.error} onRetry={loadMore} onClose={() => setMore({})} />}
      {log.data?.nextCursor && (
        <Btn tone="secondary" alignSelf="center" onPress={loadMore} disabled={more.busy}>
          {more.busy ? 'Đang tải…' : 'Tải thêm'}
        </Btn>
      )}
    </>
  )
}
