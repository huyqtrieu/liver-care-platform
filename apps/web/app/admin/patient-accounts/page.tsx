'use client'

import { api, fmt, linkLevelLabel, type PatientLink, type PatientUser, statusLabel } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  type Col,
  DataTable,
  Disclosure,
  EmptyState,
  Notice,
  Num,
  Pill,
  SearchField,
  SkeletonList,
  Surface,
  TabBar,
  TextField,
  useQuery,
} from '@liver-care/ui'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'

type Link = PatientLink & { patientCode: string }
type Account = PatientUser & { links: Link[] }
type Tab = 'tat-ca' | 'tam-khoa'

export default function Page() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense>
      <PatientAccounts />
    </Suspense>
  )
}

const live = (l: Link) => l.status === 'active' || l.status === 'pending'

/** "Mẹ của GN-2411", "Tự quản lý GH-0512": who this account is to one record. */
const whose = (l: Link) => (l.basis === 'self' ? `Tự quản lý ${l.patientCode}` : `${l.relation} của ${l.patientCode}`)
const linkText = (l: Link) => `${whose(l)} · ${l.status === 'pending' ? 'Chờ xác minh' : linkLevelLabel[l.level]}`

function PatientAccounts() {
  const search = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const tab: Tab = search.get('trang-thai') === 'tam-khoa' ? 'tam-khoa' : 'tat-ca'
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string>()
  // One load, filtered here, so both tab counts stay right and typing does not refetch.
  const users = useQuery(() => api.patientUsers())

  const all = users.data ?? []
  const code = q.trim().toUpperCase()
  const digits = q.replace(/\D/g, '')
  const rows = all.filter(
    (u) =>
      (tab === 'tat-ca' || u.status === 'locked') &&
      (!code ||
        u.links.some((l) => l.patientCode.includes(code)) ||
        (digits.length >= 3 && u.phone.replace(/\D/g, '').includes(digits))),
  )
  const patch = (id: string, f: (u: Account) => Account) => users.setData(all.map((u) => (u.id === id ? f(u) : u)))

  const cols: Col<Account>[] = [
    {
      key: 'user',
      label: 'Người dùng',
      flex: 1,
      render: (u) => (
        <>
          <Body small strong numberOfLines={1}>
            {u.name}
          </Body>
          {/* Phones have no room for the record column, so the link moves under the name. */}
          <YStack display={{ default: 'flex', md: 'none' }} maxWidth="100%">
            <Caption numberOfLines={2}>
              {u.links.filter(live).map(linkText).join(', ') || 'Chưa liên kết hồ sơ'}
            </Caption>
          </YStack>
        </>
      ),
    },
    {
      key: 'phone',
      label: 'Số điện thoại',
      width: 120,
      hideBelow: 'md',
      render: (u) => <Num scale="small">{fmt.maskPhone(u.phone)}</Num>,
    },
    {
      key: 'links',
      label: 'Hồ sơ liên kết',
      flex: 1.4,
      hideBelow: 'md',
      // Only a link still to be verified gets a pill.
      render: (u) => {
        const links = u.links.filter(live)
        if (!links.length) return <Caption>Chưa liên kết hồ sơ</Caption>
        return links.map((l) =>
          l.status === 'pending' ? (
            <XStack key={l.id} gap={8} alignItems="center" flexWrap="wrap">
              <Body small>{whose(l)}</Body>
              <Pill>Chờ xác minh</Pill>
            </XStack>
          ) : (
            <Body key={l.id} small>
              {linkText(l)}
            </Body>
          ),
        )
      },
    },
    {
      key: 'login',
      label: 'Đăng nhập gần nhất',
      width: 136,
      hideBelow: 'xl',
      render: (u) =>
        u.lastLoginAt ? <Num scale="small">{fmt.ago(u.lastLoginAt)}</Num> : <Caption>Chưa đăng nhập</Caption>,
    },
    {
      key: 'status',
      label: 'Trạng thái',
      width: 110,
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
      <PageHead title="Tài khoản người bệnh" />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} gap={12} maxWidth={1280}>
        <XStack gap={12} flexWrap="wrap" alignItems="center">
          <TabBar
            tabs={[
              { value: 'tat-ca', label: 'Tất cả', count: all.length },
              { value: 'tam-khoa', label: 'Tạm khóa', count: all.filter((u) => u.status === 'locked').length },
            ]}
            value={tab}
            onChange={(t) => router.replace(t === 'tam-khoa' ? `${path}?trang-thai=tam-khoa` : path)}
          />
          <SearchField
            value={q}
            onChangeText={setQ}
            placeholder="Số điện thoại hoặc mã hồ sơ"
            label="Tìm tài khoản theo số điện thoại hoặc mã hồ sơ"
            width={300}
          />
        </XStack>
        <Surface overflow="hidden">
          {users.error ? (
            <YStack padding={16}>
              <Notice text={users.error} onRetry={users.reload} />
            </YStack>
          ) : users.loading && !users.data ? (
            <SkeletonList rows={6} label="Đang tải tài khoản người bệnh" />
          ) : !all.length ? (
            <EmptyState
              title="Chưa có tài khoản người bệnh"
              body="Tài khoản được tạo khi điều dưỡng đăng ký người bệnh."
            />
          ) : !rows.length && !q.trim() ? (
            <EmptyState
              title="Không có tài khoản bị tạm khóa"
              body="Tài khoản bị khóa sẽ hiện ở đây để mở khóa khi đã xác minh."
            />
          ) : !rows.length ? (
            <EmptyState
              title="Không có tài khoản phù hợp"
              body="Thử số điện thoại khác hoặc mã hồ sơ đầy đủ, ví dụ GN-2411."
              action={{ label: 'Xóa bộ lọc', onPress: () => (setQ(''), router.replace(path)) }}
            />
          ) : (
            <DataTable
              label="Tài khoản người bệnh"
              cols={cols}
              rows={rows}
              rowKey={(u) => u.id}
              expandedKey={open}
              onRowPress={(u) => setOpen(open === u.id ? undefined : u.id)}
              expand={(u) => (
                <YStack gap={10} maxWidth={560}>
                  {u.status === 'locked' ? (
                    <ReasonAction
                      label="Mở khóa"
                      busyLabel="Đang mở khóa…"
                      tone="secondary"
                      onConfirm={(r) =>
                        api
                          .setPatientUserStatus(u.id, 'active', r)
                          .then(() => patch(u.id, (x) => ({ ...x, status: 'active' })))
                      }
                    />
                  ) : (
                    <Disclosure label="Tạm khóa">
                      <ReasonAction
                        label="Tạm khóa"
                        busyLabel="Đang khóa…"
                        tone="danger"
                        hint="Người dùng bị đăng xuất và không đăng nhập được cho đến khi mở khóa."
                        onConfirm={(r) =>
                          api
                            .setPatientUserStatus(u.id, 'locked', r)
                            .then(() => patch(u.id, (x) => ({ ...x, status: 'locked' })))
                        }
                      />
                    </Disclosure>
                  )}
                  {u.links.filter(live).map((l) => (
                    <Disclosure key={l.id} label={`Thu hồi liên kết ${l.patientCode}`}>
                      <ReasonAction
                        label="Thu hồi"
                        busyLabel="Đang thu hồi…"
                        tone="danger"
                        hint={`${l.relation} không còn xem được hồ sơ ${l.patientCode}.`}
                        onConfirm={(r) =>
                          api.revokeLink(l.id, r).then(() =>
                            patch(u.id, (x) => ({
                              ...x,
                              links: x.links.map((y) => (y.id === l.id ? { ...y, status: 'revoked' as const } : y)),
                            })),
                          )
                        }
                      />
                    </Disclosure>
                  ))}
                </YStack>
              )}
            />
          )}
        </Surface>
      </YStack>
    </Shell>
  )
}

/** Security action: reason required, row changes only after the server says yes. */
function ReasonAction({
  label,
  busyLabel,
  tone,
  hint,
  onConfirm,
}: {
  label: string
  busyLabel: string
  tone: 'danger' | 'secondary'
  hint?: string
  onConfirm: (reason: string) => Promise<unknown>
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const submit = async () => {
    if (!reason.trim()) return setErr('Nhập lý do.')
    setBusy(true)
    setErr(undefined)
    try {
      await onConfirm(reason)
    } catch (e) {
      setErr((e as Error).message)
    }
    setBusy(false)
  }
  return (
    <YStack gap={8}>
      <TextField label="Lý do" value={reason} onChangeText={setReason} hint={hint} error={err} disabled={busy} />
      <Btn tone={tone} size="sm" alignSelf="flex-start" onPress={submit} disabled={busy}>
        {busy ? busyLabel : label}
      </Btn>
    </YStack>
  )
}
