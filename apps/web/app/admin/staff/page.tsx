'use client'

import {
  type AccountStatus,
  api,
  can,
  fmt,
  normName,
  roleLabel,
  type StaffRole,
  type StaffUser,
  simulateFailureOnce,
  statusLabel,
} from '@liver-care/core'
import {
  Avatar,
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
  SkeletonList,
  Surface,
  TabBar,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { UserPlus } from 'lucide-react-native'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { RealStaffList } from '@/components/staff/RealStaffList'
import { REAL_AUTH } from '@/lib/mode'

// URL slugs, so other screens can deep-link a filtered list (?trang-thai=tam-khoa&roles=doctor).
const statusSlug: Record<string, AccountStatus> = {
  'hoat-dong': 'active',
  'da-moi': 'invited',
  'tam-khoa': 'locked',
  ngung: 'deactivated',
}
const roles: StaffRole[] = ['doctor', 'nurse', 'head', 'admin']
const roleChip: Record<StaffRole, string> = {
  doctor: 'Bác sĩ',
  nurse: 'Điều dưỡng',
  head: 'Trưởng khoa',
  admin: 'Quản trị',
}

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return <Suspense>{REAL_AUTH ? <RealStaffList /> : <StaffPage />}</Suspense>
}

function StaffPage() {
  const router = useRouter()
  const search = useSearchParams()
  const me = useMe()
  const q = useQuery(() => api.staff())
  const teams = useQuery(() => api.teams())

  const tab = search.get('trang-thai') ?? 'tat-ca'
  const role = roles.find((r) => r === search.get('roles'))
  // Local copy: a controlled input fed only from the URL drops keystrokes while replace() is in flight.
  const [text, setText] = useState(search.get('q') ?? '')
  const setParam = (k: string, v?: string) => {
    const next = new URLSearchParams(search)
    if (v) next.set(k, v)
    else next.delete(k)
    router.replace(`?${next}`, { scroll: false })
  }

  const all = q.data ?? []
  const status = statusSlug[tab]
  const needle = normName(text.trim(), false)
  // api.staff() already orders: Tạm khóa, Đã mời, then by name.
  const rows = all.filter(
    (u) =>
      (!status || u.status === status) &&
      (!role || u.role === role) &&
      (!needle || normName(`${u.name} ${u.username}`, false).includes(needle)),
  )
  const filtered = !!(status || role || needle)
  const count = (s?: AccountStatus) => all.filter((u) => !s || u.status === s).length
  // Invited accounts count too: they show 'Chưa bật' in the table.
  const noMfa = all.filter((u) => u.status !== 'deactivated' && !u.mfa).length
  const teamName = (id: string) => teams.data?.find((t) => t.id === id)?.name ?? id
  const manage = can(me, 'user:manage')
  const invite = () => router.push('/admin/staff/new')

  const cols: Col<StaffUser>[] = [
    {
      key: 'name',
      label: 'Họ tên',
      flex: 1,
      render: (u) => (
        <XStack gap={12} alignItems="center" alignSelf="stretch" minWidth={0}>
          <Avatar name={u.name} size={32} />
          <YStack flex={1} minWidth={0}>
            <Text fontFamily="$body" fontSize="$2" lineHeight="$2" fontWeight="600" color="$ink" numberOfLines={1}>
              {u.name}
            </Text>
            {/* The role has its own column from md up; the title shows only when it says more. */}
            {u.title && u.title !== roleLabel[u.role] ? (
              <Caption numberOfLines={1}>{u.title}</Caption>
            ) : (
              <YStack display={{ default: 'flex', md: 'none' }}>
                <Caption numberOfLines={1}>{roleLabel[u.role]}</Caption>
              </YStack>
            )}
          </YStack>
        </XStack>
      ),
    },
    {
      key: 'role',
      label: 'Vai trò',
      width: 120,
      hideBelow: 'md',
      render: (u) => <Caption color="$ink">{roleLabel[u.role]}</Caption>,
    },
    {
      key: 'teams',
      label: 'Nhóm điều trị',
      flex: 0.8,
      hideBelow: 'xl',
      render: (u) => <Caption numberOfLines={2}>{u.teamIds.length ? u.teamIds.map(teamName).join(', ') : '—'}</Caption>,
    },
    // 2FA off matters only on a working account; an invite has not set it up yet by design.
    {
      key: 'mfa',
      label: '2FA',
      width: 72,
      hideBelow: 'md',
      render: (u) => (
        <Caption color={u.status === 'active' && !u.mfa ? '$caution' : '$inkMuted'}>
          {u.mfa ? 'Đã bật' : 'Chưa bật'}
        </Caption>
      ),
    },
    {
      key: 'login',
      label: 'Đăng nhập gần nhất',
      width: 136,
      hideBelow: 'xl',
      render: (u) => (
        <Num scale="small" tone={u.lastLoginAt ? undefined : 'muted'}>
          {u.lastLoginAt ? fmt.ago(u.lastLoginAt) : '—'}
        </Num>
      ),
    },
    {
      key: 'patients',
      label: 'Bệnh nhân',
      width: 80,
      align: 'right',
      hideBelow: 'md',
      render: (u) => <Num scale="small">{u.role === 'admin' ? '—' : u.patientCount}</Num>,
    },
    {
      key: 'status',
      label: 'Trạng thái',
      width: 128,
      // Only exceptions get a pill; a working account reads as quiet text.
      render: (u) =>
        u.status === 'active' ? (
          <Caption>{statusLabel.active}</Caption>
        ) : (
          <Pill tint={u.status === 'locked' ? 'danger' : 'neutral'}>{statusLabel[u.status]}</Pill>
        ),
    },
  ]

  return (
    <Shell>
      <PageHead
        title="Nhân sự"
        description={
          q.data
            ? `${all.length} tài khoản${noMfa ? ` · ${noMfa} chưa bật xác thực 2 bước` : ''}`
            : 'Tài khoản bác sĩ, điều dưỡng và quản trị của khoa'
        }
        action={
          manage ? (
            <Btn size="sm" icon={UserPlus} onPress={invite}>
              Mời nhân sự
            </Btn>
          ) : null
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={12} maxWidth={1280}>
        <TabBar
          tabs={[
            { value: 'tat-ca', label: 'Tất cả', count: count() },
            { value: 'hoat-dong', label: statusLabel.active, count: count('active') },
            { value: 'da-moi', label: statusLabel.invited, count: count('invited') },
            { value: 'tam-khoa', label: statusLabel.locked, count: count('locked') },
            { value: 'ngung', label: statusLabel.deactivated, count: count('deactivated') },
          ]}
          value={tab}
          onChange={(v) => setParam('trang-thai', v === 'tat-ca' ? undefined : v)}
        />
        <XStack gap={8} flexWrap="wrap" alignItems="center">
          {roles.map((r) => (
            <Chip
              key={r}
              role="radio"
              selected={role === r}
              onPress={() => setParam('roles', role === r ? undefined : r)}
            >
              {roleChip[r]}
            </Chip>
          ))}
          <YStack flex={1} minWidth={240} maxWidth={360} marginLeft="auto">
            <SearchField
              value={text}
              onChangeText={(v) => {
                setText(v)
                setParam('q', v || undefined)
              }}
              placeholder="Tìm theo tên hoặc tên đăng nhập"
              label="Tìm nhân sự"
            />
          </YStack>
        </XStack>

        {q.error && <Notice text={q.error} onRetry={q.reload} />}
        <Surface overflow="hidden">
          {q.loading ? (
            <SkeletonList rows={6} label="Đang tải nhân sự" />
          ) : q.error ? null : !all.length ? (
            <EmptyState
              title="Chưa có tài khoản nhân sự"
              body="Mời bác sĩ và điều dưỡng để họ nhận báo cáo từ người bệnh và người nhà."
              action={manage ? { label: 'Mời nhân sự', onPress: invite } : undefined}
            />
          ) : !rows.length && filtered ? (
            <EmptyState
              title="Không có tài khoản phù hợp"
              body="Thử bỏ bớt bộ lọc hoặc đổi từ khóa tìm kiếm."
              action={{
                label: 'Xóa bộ lọc',
                onPress: () => {
                  setText('')
                  router.replace('?', { scroll: false })
                },
              }}
            />
          ) : (
            <DataTable
              label="Danh sách nhân sự"
              cols={cols}
              rows={rows}
              rowKey={(u) => u.id}
              onRowPress={(u) => router.push(`/admin/staff/${u.id}`)}
            />
          )}
        </Surface>
        {/* Dev-only: lets a tester see the optimistic rollback. Kept out of the page header. */}
        {process.env.NODE_ENV === 'development' && (
          <Btn tone="quiet" size="sm" alignSelf="flex-start" onPress={simulateFailureOnce}>
            Giả lập mất mạng
          </Btn>
        )}
      </YStack>
    </Shell>
  )
}
