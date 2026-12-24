'use client'

import { api, roleLabel, type StaffRole } from '@liver-care/core'
import { Btn, Caption, Chip, Notice, Segmented, Skeleton, Surface, TextField, useQuery } from '@liver-care/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { BffError } from '@/lib/client/fetch'
import { inviteStaff } from '@/lib/client/staff'
import { REAL_AUTH } from '@/lib/mode'

const roles: StaffRole[] = ['doctor', 'nurse', 'head', 'admin']
const clinical = (r: StaffRole) => r === 'doctor' || r === 'nurse'
// Real sign-in (M2-L14): teams are assigned after activation through a head-approved request (M2-L15a).
const pickTeams = (r: StaffRole) => !REAL_AUTH && clinical(r)
const phoneOk = (s: string) => /^0\d{9}$/.test(s.replace(/\s/g, ''))

/** Same shape as the seed (Lâm Quốc Bảo → lqbao): initials of the other words, then the given name; title prefixes dropped. */
function suggestUsername(name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z\s.]/g, '')
    .split(/\s+/)
    .filter((w) => w && !w.endsWith('.'))
  const last = words.pop() ?? ''
  return words.map((w) => w[0]).join('') + last
}

export default function InviteStaff() {
  const router = useRouter()
  const teams = useQuery(() => api.teams())
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [username, setUsername] = useState<string>() // undefined = follow the name
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<StaffRole>('doctor')
  const [teamIds, setTeamIds] = useState<string[]>([])
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [sent, setSent] = useState<{ name: string; token?: string; waiting?: boolean; unsent?: boolean }>()

  const user = username ?? suggestUsername(name)
  const errors = {
    name: !name.trim() ? 'Nhập họ tên.' : undefined,
    username: !user.trim() ? 'Nhập tên đăng nhập.' : undefined,
    phone: !phoneOk(phone) ? 'Số điện thoại cần 10 số, bắt đầu bằng 0.' : undefined,
    teams: pickTeams(role) && !teamIds.length ? 'Chọn ít nhất một nhóm điều trị.' : undefined,
  }

  async function submit() {
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    setBusy(true)
    setError(undefined)
    try {
      if (REAL_AUTH) {
        const r = await inviteStaff({ name, title: title || undefined, username: user, phone, role })
        return setSent({ name, waiting: r.status === 'pendingApproval', unsent: r.status === 'sendFailed' })
      }
      const r = await api.inviteStaff({
        name,
        title,
        username: user,
        phone,
        role,
        teamIds: clinical(role) ? teamIds : [],
      })
      setSent({ name: r.user.name, token: r.demoToken })
    } catch (e) {
      setError(
        e instanceof BffError
          ? e.details.includes('username:taken')
            ? 'Tên đăng nhập đã được dùng.'
            : e.status === 400
              ? 'Thông tin chưa hợp lệ. Kiểm tra tên đăng nhập (chữ thường, số, dấu chấm) và số điện thoại.'
              : 'Không gửi được lời mời. Thử lại.'
          : (e as Error).message,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell need="user:manage">
      <PageHead title="Mời nhân sự" back={{ href: '/admin/staff', label: 'Nhân sự' }} />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48}>
        <Surface padding={24} gap={16} maxWidth={760}>
          {sent ? (
            <>
              {/* [mock] a real backend sends this link only by SMS to the invitee; the admin never sees it.
                  Client navigation keeps the in-memory invite; pasting the URL (full reload) would lose it. */}
              <Notice
                tone={sent.unsent ? 'caution' : 'info'}
                text={
                  sent.waiting
                    ? `Đã tạo lời mời cho ${sent.name}. Liên kết kích hoạt được gửi sau khi trưởng khoa duyệt.`
                    : sent.unsent
                      ? `Đã tạo tài khoản cho ${sent.name} nhưng chưa gửi được link kích hoạt. Mở dòng của người này trong danh sách và bấm "Gửi lại link".`
                      : `Đã gửi lời mời đến ${sent.name}.`
                }
                action={
                  sent.token
                    ? {
                        label: 'Mở liên kết kích hoạt (bản thử)',
                        onPress: () => router.push(`/activate/${sent.token}`),
                      }
                    : undefined
                }
              />
              <Btn alignSelf="flex-start" onPress={() => router.push('/admin/staff?trang-thai=da-moi')}>
                Về danh sách
              </Btn>
            </>
          ) : (
            <>
              <XStack gap={16} flexDirection={{ default: 'column', md: 'row' }}>
                <YStack flex={{ default: 'none', md: 1 }}>
                  <TextField
                    label="Họ tên"
                    value={name}
                    onChangeText={setName}
                    placeholder="BS. Nguyễn Văn An"
                    error={tried ? errors.name : undefined}
                  />
                </YStack>
                <YStack flex={{ default: 'none', md: 1 }}>
                  <TextField label="Chức danh" value={title} onChangeText={setTitle} placeholder="Bác sĩ điều trị" />
                </YStack>
              </XStack>
              <XStack gap={16} flexDirection={{ default: 'column', md: 'row' }}>
                <YStack flex={{ default: 'none', md: 1 }}>
                  <TextField
                    label="Tên đăng nhập"
                    value={user}
                    onChangeText={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))}
                    hint="Gợi ý từ họ tên, sửa được. Không trùng với tài khoản khác."
                    autoComplete="off"
                    error={tried ? errors.username : undefined}
                  />
                </YStack>
                <YStack flex={{ default: 'none', md: 1 }}>
                  <TextField
                    label="Số điện thoại nhận liên kết kích hoạt"
                    value={phone}
                    onChangeText={setPhone}
                    inputMode="tel"
                    placeholder="0903 123 456"
                    tabular
                    error={tried ? errors.phone : undefined}
                  />
                </YStack>
              </XStack>
              <YStack gap={6}>
                <Text fontFamily="$body" fontSize="$2" lineHeight="$2" fontWeight="500" color="$ink">
                  Vai trò
                </Text>
                <Segmented
                  label="Vai trò"
                  options={roles.map((r) => ({ value: r, label: roleLabel[r] }))}
                  value={role}
                  onChange={setRole}
                />
                {!clinical(role) && (
                  <Caption color="$caution">Vai trò có quyền rộng. Thay đổi này được đưa vào mục cần xem xét.</Caption>
                )}
                {REAL_AUTH && role !== 'admin' && (
                  <Caption>
                    Vai trò lâm sàng: liên kết chỉ được gửi sau khi trưởng khoa duyệt. Gán nhóm sau khi kích hoạt.
                  </Caption>
                )}
              </YStack>
              {pickTeams(role) && (
                <YStack gap={6}>
                  <Text fontFamily="$body" fontSize="$2" lineHeight="$2" fontWeight="500" color="$ink">
                    Nhóm điều trị
                  </Text>
                  {teams.data ? (
                    <XStack gap={8} flexWrap="wrap">
                      {teams.data.map((t) => (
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
                  ) : teams.error ? (
                    <Notice text={teams.error} onRetry={teams.reload} />
                  ) : (
                    <Skeleton height={34} width={240} />
                  )}
                  {tried && errors.teams && (
                    <Caption color="$danger" role="alert">
                      {errors.teams}
                    </Caption>
                  )}
                </YStack>
              )}
              <Caption>
                Liên kết kích hoạt gửi qua SMS, hết hạn sau 72 giờ. Người được mời tự đặt mật khẩu và bật xác thực 2
                bước.
              </Caption>
              {error && <Notice text={error} onClose={() => setError(undefined)} />}
              <Btn alignSelf="flex-start" onPress={submit} disabled={busy}>
                {busy ? 'Đang gửi…' : 'Gửi lời mời'}
              </Btn>
            </>
          )}
        </Surface>
      </YStack>
    </Shell>
  )
}
