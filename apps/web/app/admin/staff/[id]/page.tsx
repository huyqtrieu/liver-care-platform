'use client'

import {
  api,
  auditLabel,
  can,
  canManageUser,
  fmt,
  hasPerm,
  roleLabel,
  type StaffRole,
  statusLabel,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Chip,
  Disclosure,
  EmptyState,
  Heading,
  Notice,
  Num,
  Pill,
  Segmented,
  Skeleton,
  SkeletonList,
  Surface,
  TextField,
  useMe,
  useQuery,
} from '@liver-care/ui'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'

const roles: StaffRole[] = ['doctor', 'nurse', 'head', 'admin']
const clinical = (r: StaffRole) => r === 'doctor' || r === 'nurse'
const sameSet = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join()

export default function StaffDetail() {
  const { id } = useParams<{ id: string }>()
  const me = useMe()
  const router = useRouter()
  const q = useQuery(() => api.staffMember(id), [id])
  const teams = useQuery(() => api.teams())
  // The last-admin rule needs the list; api.ts enforces it, this only hides actions that would fail.
  const admins = useQuery(() => api.staff({ role: 'admin', status: 'active' }))
  const [busy, setBusy] = useState<string>()
  const [error, setError] = useState<string>()
  const [link, setLink] = useState<string>()
  const u = q.data

  /** Security actions are pessimistic: the screen changes only after the api succeeds. */
  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key)
    setError(undefined)
    try {
      const r = await fn()
      if (r && typeof r === 'object' && 'demoToken' in r) setLink(`/activate/${(r as { demoToken: string }).demoToken}`)
      q.reload()
      admins.reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(undefined)
    }
  }

  if (q.loading && !u) {
    return (
      <Shell>
        <PageHead title="Nhân sự" back={{ href: '/admin/staff', label: 'Nhân sự' }} />
        <XStack
          paddingHorizontal={{ default: 12, md: 24 }}
          gap={16}
          flexDirection={{ default: 'column', lg: 'row' }}
          maxWidth={1280}
        >
          <Surface flex={{ default: 'none', lg: 1 }} width="100%" padding={20} gap={12}>
            <Skeleton height={20} width={160} />
            <Skeleton height={34} width="80%" />
            <Skeleton height={20} width={160} />
            <Skeleton height={34} width="60%" />
          </Surface>
          <Surface width={{ default: '100%', lg: 380 }} overflow="hidden">
            <SkeletonList rows={5} label="Đang tải tài khoản" />
          </Surface>
        </XStack>
      </Shell>
    )
  }

  if (!u) {
    const missing = q.error === 'Không tìm thấy tài khoản.'
    return (
      <Shell>
        <PageHead title="Nhân sự" back={{ href: '/admin/staff', label: 'Nhân sự' }} />
        <YStack paddingHorizontal={{ default: 12, md: 24 }} maxWidth={880}>
          {missing ? (
            <Surface>
              <EmptyState title="Không tìm thấy tài khoản" body="Tài khoản này không có trong danh sách nhân sự." />
            </Surface>
          ) : (
            <Notice text={q.error ?? 'Không tải được tài khoản.'} onRetry={q.reload} />
          )}
        </YStack>
      </Shell>
    )
  }

  const teamNames = u.teams.map((t) => t.name).join(', ')
  const self = me?.id === u.id
  const lastAdmin = u.role === 'admin' && u.status === 'active' && admins.data?.length === 1
  const manage = canManageUser(me, u.id) && !lastAdmin
  const blockedNote = can(me, 'user:manage')
    ? self
      ? 'Bạn không thể tự thay đổi vai trò hay trạng thái tài khoản của mình.'
      : lastAdmin
        ? 'Phải còn ít nhất một quản trị hệ thống.'
        : undefined
    : undefined

  return (
    <Shell>
      <PageHead
        title={u.name}
        description={[roleLabel[u.role], teamNames].filter(Boolean).join(' · ')}
        back={{ href: '/admin/staff', label: 'Nhân sự' }}
        action={
          u.status === 'active' ? (
            <Caption>{statusLabel.active}</Caption>
          ) : (
            <Pill tint={u.status === 'locked' ? 'danger' : 'neutral'}>{statusLabel[u.status]}</Pill>
          )
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={16} maxWidth={1280}>
        {error && <Notice text={error} onClose={() => setError(undefined)} />}
        {/* [mock] a real backend sends this link only by SMS to the staff member; the admin never sees it. */}
        {/* [mock] a real backend sends the link only by SMS. Client navigation keeps the in-memory token. */}
        {link && (
          <Notice
            tone="info"
            text="Đã gửi liên kết qua SMS."
            action={{ label: 'Mở liên kết kích hoạt (bản thử)', onPress: () => router.push(link) }}
            onClose={() => setLink(undefined)}
          />
        )}
        {u.ledPatients.length > 0 && (
          <YStack gap={6}>
            {/* Leading patients is normal for a working doctor; it needs action only once the account stops working. */}
            {u.status === 'active' ? (
              <Caption>
                Đang phụ trách {u.ledPatients.length} người bệnh ({u.ledPatients.map((p) => p.code).join(', ')}). Trưởng
                khoa cần giao lại trước khi khóa tài khoản.
              </Caption>
            ) : (
              <Notice
                tone="caution"
                text={`${u.name} đang phụ trách ${u.ledPatients.length} người bệnh (${u.ledPatients.map((p) => p.code).join(', ')}). Trưởng khoa cần giao lại.`}
              />
            )}
            {/* Warn only: team scope keeps care going until the head reassigns. Admin cannot open records, so plain codes. */}
            {hasPerm(me, 'record:read') && (
              <XStack gap={12} flexWrap="wrap" paddingHorizontal={14}>
                {u.ledPatients.map((p) => (
                  <Link key={p.id} href={`/doctor/patients/${p.id}`} style={{ textDecoration: 'none' }}>
                    <Num scale="small" color="$brand" fontWeight="600">
                      {p.code}
                    </Num>
                  </Link>
                ))}
              </XStack>
            )}
          </YStack>
        )}

        <XStack gap={16} flexDirection={{ default: 'column', lg: 'row' }} alignItems="flex-start">
          <YStack flex={{ default: 'none', lg: 1 }} gap={16} width="100%" minWidth={0}>
            <RoleCard
              key={`${u.role}:${u.teamIds.join()}`}
              role={u.role}
              teamIds={u.teamIds}
              teams={teams.data ?? []}
              manage={manage}
              busy={busy === 'role'}
              onSave={(role, teamIds, reason) => act('role', () => api.updateStaff(u.id, { role, teamIds }, reason))}
            />

            <Section title="Tài khoản">
              <Row label="Xác thực 2 bước">
                <Body small color={u.status === 'active' && !u.mfa ? '$caution' : '$ink'}>
                  {u.mfa ? 'Đã bật' : 'Chưa bật'}
                </Body>
              </Row>
              <Row label="Mật khẩu">
                {manage && u.status !== 'deactivated' ? (
                  <Btn
                    tone="secondary"
                    size="sm"
                    disabled={!!busy}
                    onPress={() => act('reset', () => api.resetPassword(u.id))}
                  >
                    {busy === 'reset' ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}
                  </Btn>
                ) : (
                  <Caption>{u.status === 'invited' ? 'Chưa đặt mật khẩu' : '—'}</Caption>
                )}
              </Row>
              {manage && <Caption>Đặt lại mật khẩu kết thúc mọi phiên đăng nhập của tài khoản này.</Caption>}
              {u.lastLoginAt && (
                <Row label="Đăng nhập gần nhất">
                  <Num scale="small">{fmt.ago(u.lastLoginAt)}</Num>
                </Row>
              )}
              {manage && u.status === 'active' && (
                <ReasonAction
                  label="Tạm khóa"
                  confirm="Tạm khóa tài khoản"
                  busyLabel="Đang khóa…"
                  tone="danger"
                  busy={busy === 'lock'}
                  disabled={!!busy}
                  onConfirm={(r) => act('lock', () => api.setStaffStatus(u.id, 'locked', r))}
                />
              )}
              {manage && u.status === 'locked' && (
                <ReasonAction
                  label="Mở khóa"
                  confirm="Mở khóa"
                  busyLabel="Đang mở khóa…"
                  tone="secondary"
                  busy={busy === 'unlock'}
                  disabled={!!busy}
                  onConfirm={(r) => act('unlock', () => api.setStaffStatus(u.id, 'active', r))}
                />
              )}
              {manage && u.status === 'invited' && (
                <>
                  <Btn
                    tone="secondary"
                    size="sm"
                    alignSelf="flex-start"
                    disabled={!!busy}
                    onPress={() => act('resend', () => api.resendInvite(u.id))}
                  >
                    {busy === 'resend' ? 'Đang gửi…' : 'Gửi lại lời mời'}
                  </Btn>
                  <ReasonAction
                    label="Hủy lời mời"
                    confirm="Hủy lời mời"
                    busyLabel="Đang hủy…"
                    tone="danger"
                    busy={busy === 'cancel'}
                    disabled={!!busy}
                    onConfirm={(r) => act('cancel', () => api.setStaffStatus(u.id, 'deactivated', r))}
                  />
                </>
              )}
              {manage && u.status !== 'deactivated' && u.status !== 'invited' && (
                <ReasonAction
                  label="Ngừng hoạt động"
                  confirm="Ngừng hoạt động"
                  busyLabel="Đang ngừng…"
                  tone="danger"
                  busy={busy === 'deactivate'}
                  disabled={!!busy}
                  onConfirm={(r) => act('deactivate', () => api.setStaffStatus(u.id, 'deactivated', r))}
                />
              )}
              {blockedNote && <Caption color="$caution">{blockedNote}</Caption>}
              <Caption>Tài khoản không bị xóa. Tên vẫn giữ trên hồ sơ và nhật ký.</Caption>
            </Section>
          </YStack>

          <Surface width={{ default: '100%', lg: 380 }} flexShrink={0} paddingVertical={16} gap={4}>
            <Heading paddingHorizontal={20} paddingBottom={8} fontSize="$3" lineHeight="$3">
              Hoạt động gần đây
            </Heading>
            {u.recent.length ? (
              u.recent.map((e, i) => (
                <XStack
                  key={e.id}
                  paddingHorizontal={20}
                  paddingVertical={8}
                  gap={12}
                  alignItems="baseline"
                  borderTopWidth={i ? 1 : 0}
                  borderColor="$line"
                >
                  <Num scale="small" tone="muted" width={92} flexShrink={0}>
                    {fmt.date(e.at).slice(0, 5)} {fmt.time(e.at)}
                  </Num>
                  <Body small flex={1} numberOfLines={2}>
                    {auditLabel[e.action] ?? e.action}
                    {/* the label of access.denied already says it */}
                    {e.outcome === 'denied' && e.action !== 'access.denied' ? ' (bị từ chối)' : ''}
                  </Body>
                  {e.patientCode ? (
                    <Num scale="small" tone="muted">
                      {e.patientCode}
                    </Num>
                  ) : null}
                </XStack>
              ))
            ) : (
              <EmptyState
                compact
                title="Chưa có hoạt động"
                body={
                  can(me, 'audit:read')
                    ? 'Tài khoản này chưa có thao tác nào được ghi lại.'
                    : 'Cần quyền xem nhật ký truy cập.'
                }
              />
            )}
            {can(me, 'audit:read') && (
              <YStack paddingHorizontal={20} paddingTop={8}>
                <Link href={`/admin/audit-log?nguoi=${u.id}`} style={{ textDecoration: 'none' }}>
                  <Text fontFamily="$body" fontSize="$2" lineHeight="$2" fontWeight="600" color="$brand">
                    Xem đầy đủ trong nhật ký
                  </Text>
                </Link>
              </YStack>
            )}
          </Surface>
        </XStack>
      </YStack>
    </Shell>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Surface padding={20} gap={12}>
      <Heading fontSize="$3" lineHeight="$3">
        {title}
      </Heading>
      {children}
    </Surface>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <XStack gap={12} alignItems="center" minHeight={34} flexWrap="wrap">
      <Caption width={160}>{label}</Caption>
      {children}
    </XStack>
  )
}

/** Role and teams; keyed on the saved values so a successful save resets the draft. */
function RoleCard({
  role: savedRole,
  teamIds: savedTeams,
  teams,
  manage,
  busy,
  onSave,
}: {
  role: StaffRole
  teamIds: string[]
  teams: { id: string; name: string }[]
  manage: boolean
  busy: boolean
  onSave: (role: StaffRole, teamIds: string[], reason: string) => void
}) {
  const [role, setRole] = useState(savedRole)
  const [teamIds, setTeamIds] = useState(savedTeams)
  const [reason, setReason] = useState('')
  const wanted = clinical(role) ? teamIds : []
  const dirty = role !== savedRole || !sameSet(wanted, savedTeams)
  const needTeam = clinical(role) && !teamIds.length

  return (
    <Section title="Vai trò và nhóm">
      {manage ? (
        <>
          <Segmented
            label="Vai trò"
            options={roles.map((r) => ({ value: r, label: roleLabel[r] }))}
            value={role}
            onChange={setRole}
          />
          {role !== savedRole && !clinical(role) && (
            <Caption color="$caution">Vai trò có quyền rộng. Thay đổi này được đưa vào mục cần xem xét.</Caption>
          )}
          {clinical(role) && (
            <XStack gap={8} flexWrap="wrap">
              {teams.map((t) => (
                <Chip
                  key={t.id}
                  selected={teamIds.includes(t.id)}
                  onPress={() =>
                    setTeamIds(teamIds.includes(t.id) ? teamIds.filter((x) => x !== t.id) : [...teamIds, t.id])
                  }
                >
                  {t.name}
                </Chip>
              ))}
            </XStack>
          )}
          {needTeam && <Caption color="$danger">Chọn ít nhất một nhóm điều trị.</Caption>}
          {dirty && (
            <YStack gap={10} maxWidth={480}>
              <TextField
                label="Lý do thay đổi"
                value={reason}
                onChangeText={setReason}
                placeholder="Ví dụ: chuyển sang nhóm ghép gan người lớn"
              />
              <Btn
                alignSelf="flex-start"
                disabled={busy || !reason.trim() || needTeam}
                onPress={() => onSave(role, wanted, reason)}
              >
                {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
              </Btn>
            </YStack>
          )}
        </>
      ) : (
        <>
          <Row label="Vai trò">
            <Body small>{roleLabel[savedRole]}</Body>
          </Row>
          {clinical(savedRole) && (
            <Row label="Nhóm điều trị">
              <Body small>{savedTeams.map((id) => teams.find((t) => t.id === id)?.name ?? id).join(', ') || '—'}</Body>
            </Row>
          )}
        </>
      )}
    </Section>
  )
}

/** Destructive or security action: inline reason field and a confirm button, never a modal. */
function ReasonAction({
  label,
  confirm,
  busyLabel,
  tone,
  busy,
  disabled,
  onConfirm,
}: {
  label: string
  confirm: string
  busyLabel: string
  tone: 'danger' | 'secondary'
  busy: boolean
  disabled: boolean
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  return (
    <Disclosure label={label}>
      <YStack gap={10} maxWidth={480} paddingBottom={4}>
        <TextField label="Lý do" value={reason} onChangeText={setReason} hint="Ghi vào nhật ký truy cập." />
        <Btn
          tone={tone}
          size="sm"
          alignSelf="flex-start"
          disabled={disabled || !reason.trim()}
          onPress={() => onConfirm(reason)}
        >
          {busy ? busyLabel : confirm}
        </Btn>
      </YStack>
    </Disclosure>
  )
}
