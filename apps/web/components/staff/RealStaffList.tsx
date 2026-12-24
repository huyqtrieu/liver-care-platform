'use client'

import type { StaffList } from '@liver-care/contracts'
import { hasPerm, roleLabel, statusLabel } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  type Col,
  DataTable,
  EmptyState,
  Notice,
  Pill,
  SkeletonList,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { UserPlus } from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { BffError } from '@/lib/client/fetch'
import { requestMfaReset, resendLink, staffList } from '@/lib/client/staff'
import { RealStaffApprovals } from './RealStaffApprovals'
import { StaffActions } from './StaffActions'

export type Staff = StaffList['data'][number]

/**
 * /admin/staff on the real API (M2-L15a/b): every account with role, status, 2FA and teams; the head's approval box on
 * top. Row actions: requests the head approves (MFA reset, FR-901), the admin's direct changes (M2-L15b) and sending
 * an unused link again (AF-06).
 */
export function RealStaffList() {
  const me = useMe()
  const router = useRouter()
  const list = useQuery(() => staffList().catch(() => Promise.reject(new Error('Không tải được nhân sự. Thử lại.'))))
  const [open, setOpen] = useState<string>()
  const manage = hasPerm(me, 'user:manage')
  const rows = list.data?.data ?? []
  const noMfa = rows.filter((s) => s.status === 'active' && !s.mfa).length

  const cols: Col<Staff>[] = [
    {
      key: 'name',
      label: 'Họ tên',
      flex: 1,
      render: (s) => (
        <>
          <Body small strong numberOfLines={1}>
            {s.name}
          </Body>
          <Caption numberOfLines={1}>{s.title ?? s.username}</Caption>
        </>
      ),
    },
    {
      key: 'role',
      label: 'Vai trò',
      width: 130,
      hideBelow: 'md',
      render: (s) => <Caption color="$ink">{roleLabel[s.role]}</Caption>,
    },
    {
      key: 'mfa',
      label: '2FA',
      width: 72,
      hideBelow: 'md',
      render: (s) => (
        <Caption color={s.status === 'active' && !s.mfa ? '$caution' : '$inkMuted'}>
          {s.mfa ? 'Bật' : 'Chưa bật'}
        </Caption>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      width: 130,
      render: (s) =>
        s.lockNeedsAdmin || (s.lockedUntil && new Date(s.lockedUntil) > new Date()) ? (
          <Pill tint="danger">Đang khóa</Pill>
        ) : s.status === 'active' ? (
          <Caption>{statusLabel.active}</Caption>
        ) : (
          <Pill tint={s.status === 'locked' ? 'danger' : 'neutral'}>{statusLabel[s.status]}</Pill>
        ),
    },
  ]

  return (
    <Shell need="user:read">
      <PageHead
        title="Nhân sự"
        description={
          list.data
            ? `${rows.length} tài khoản${noMfa ? ` · ${noMfa} chưa bật xác thực 2 bước` : ''}`
            : 'Tài khoản bác sĩ, điều dưỡng và quản trị của khoa'
        }
        action={
          manage ? (
            <Btn size="sm" icon={UserPlus} onPress={() => router.push('/admin/staff/new')}>
              Mời nhân sự
            </Btn>
          ) : null
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={12} maxWidth={1280}>
        {hasPerm(me, 'staff:approve') && <RealStaffApprovals />}
        <Surface overflow="hidden">
          {list.error ? (
            <YStack padding={16}>
              <Notice text={list.error} onRetry={list.reload} />
            </YStack>
          ) : list.loading ? (
            <SkeletonList rows={6} label="Đang tải nhân sự" />
          ) : !rows.length ? (
            <EmptyState title="Chưa có tài khoản nhân viên" body="Mời nhân sự để tạo tài khoản đầu tiên." />
          ) : (
            <DataTable
              label="Nhân sự"
              cols={cols}
              rows={rows}
              rowKey={(s) => s.id}
              expandedKey={open}
              onRowPress={(s) => setOpen(open === s.id ? undefined : s.id)}
              expand={(s) =>
                manage && s.id !== me?.id ? (
                  <YStack gap={10}>
                    <StaffActions staff={s} onDone={list.reload} />
                    <ResendLink staff={s} />
                    <MfaReset staff={s} />
                  </YStack>
                ) : (
                  <Caption>{s.id === me?.id ? 'Không tự thay đổi tài khoản của mình.' : 'Chỉ xem.'}</Caption>
                )
              }
            />
          )}
        </Surface>
      </YStack>
    </Shell>
  )
}

/** FR-901 (M2-L15a): asks the head to reset this person's 2FA. */
function MfaReset({ staff: s }: { staff: Staff }) {
  const [state, setState] = useState<{ busy?: boolean; done?: boolean; error?: string }>({})
  if (s.status !== 'active' && s.status !== 'locked') return null
  const send = async () => {
    setState({ busy: true })
    try {
      await requestMfaReset(s.id)
      setState({ done: true })
    } catch (e) {
      setState({
        error:
          e instanceof BffError && e.status === 409
            ? 'Đã có đề nghị đặt lại 2FA đang chờ trưởng khoa duyệt.'
            : 'Không gửi được đề nghị. Thử lại.',
      })
    }
  }
  if (state.done) return <Caption>Đã gửi đề nghị đặt lại 2FA, chờ trưởng khoa duyệt.</Caption>
  return (
    <YStack gap={6}>
      {state.error && <Notice text={state.error} onClose={() => setState({})} />}
      <Btn size="sm" tone="secondary" alignSelf="flex-start" onPress={send} disabled={state.busy}>
        Đề nghị đặt lại xác thực 2 bước
      </Btn>
      <Caption>Khi trưởng khoa duyệt, mọi phiên của người này kết thúc và liên kết cài lại được gửi qua SMS.</Caption>
    </YStack>
  )
}

/** FR-1004 (AF-06): sends the activation or 2FA link again. The list does not say if one was sent: 409 answers that. */
function ResendLink({ staff: s }: { staff: Staff }) {
  const [state, setState] = useState<{ busy?: boolean; done?: boolean; error?: string }>({})
  if (s.status !== 'invited' && (s.status !== 'active' || s.mfa)) return null
  const send = async () => {
    setState({ busy: true })
    try {
      const { link } = await resendLink(s.id)
      setState(
        link === 'sent'
          ? { done: true }
          : { error: 'Đã tạo link mới nhưng chưa gửi được SMS. Link cũ không còn dùng được. Thử gửi lại sau ít phút.' },
      )
    } catch (e) {
      setState({
        error:
          e instanceof BffError && e.status === 409
            ? 'Chưa có link để gửi lại: đề nghị còn chờ trưởng khoa duyệt, hoặc link đã được dùng.'
            : e instanceof BffError && e.status === 429
              ? `Vừa gửi lại rồi. Thử lại sau ${Math.ceil((e.retryAfter ?? 60) / 60)} phút.`
              : 'Không gửi lại được link. Thử lại.',
      })
    }
  }
  if (state.done) return <Caption role="status">Đã gửi link mới qua SMS, có hạn 72 giờ.</Caption>
  return (
    <YStack gap={6}>
      {state.error && <Notice text={state.error} onClose={() => setState({})} />}
      <Btn size="sm" tone="secondary" alignSelf="flex-start" onPress={send} disabled={state.busy}>
        Gửi lại link
      </Btn>
      <Caption>Link mới gửi qua SMS tới số đã đăng ký. Link cũ không còn dùng được.</Caption>
    </YStack>
  )
}
