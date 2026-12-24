'use client'

import { api, authPolicy, demo, homeFor, roleLabel } from '@liver-care/core'
import {
  Btn,
  Caption,
  Checkbox,
  EmptyState,
  Field,
  Notice,
  Num,
  SkeletonList,
  TextField,
  Title,
  useQuery,
} from '@liver-care/ui'
import { Link2Off } from 'lucide-react-native'
import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { AuthCard } from '@/components/Shell'
import { BffError } from '@/lib/client/fetch'
import { activateAccount, activationInfo } from '@/lib/client/staff'
import { persist } from '@/lib/demoSession'
import { REAL_AUTH } from '@/lib/mode'

const showDemo = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO === '1'
const titles = ['Đặt mật khẩu', 'Cài xác thực hai bước', 'Cam kết bảo mật'] as const

type Invite = {
  name: string
  username: string
  role: keyof typeof roleLabel
  invitedBy?: string
  /** Real mode: the account's own TOTP secret to enrol (M2-L14); mock: the demo key. */
  key: string
  otpauthUri?: string
  pledgeVersion: number
}
/** Real sign-in (M2-L14): the API's invite; a dead link is a 404, shown as "expired" like the mock's `undefined`. */
const loadInvite = async (token: string): Promise<Invite | undefined> => {
  if (!REAL_AUTH) {
    const i = await api.inviteInfo(token)
    return i && { ...i, key: demo.inviteKey, pledgeVersion: 1 }
  }
  try {
    const i = await activationInfo(token)
    return { ...i, key: i.totpSecret }
  } catch (e) {
    if (e instanceof BffError && e.status === 404) return undefined
    throw new Error('Không tải được lời mời. Thử lại.')
  }
}
const REAL_ERROR: Record<string, string> = {
  'code:mismatch': 'Mã xác thực không đúng. Kiểm tra giờ trên điện thoại rồi nhập mã mới.',
  'pledgeVersion:outdated': 'Bản cam kết vừa được cập nhật. Tải lại trang để đọc bản mới.',
}

export default function ActivatePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const info = useQuery(() => loadInvite(token), [token])
  const [step, setStep] = useState(0)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [code, setCode] = useState('')
  const [pledge, setPledge] = useState(false)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  if (info.loading)
    return (
      <AuthCard>
        <SkeletonList rows={3} />
      </AuthCard>
    )
  if (info.error)
    return (
      <AuthCard>
        <Notice text={info.error} onRetry={info.reload} />
      </AuthCard>
    )
  if (!info.data)
    return (
      <AuthCard>
        <EmptyState icon={Link2Off} title="Liên kết đã hết hạn" body="Nhờ quản trị gửi lại lời mời." />
      </AuthCard>
    )

  const short = pw.length > 0 && pw.length < authPolicy.pwMinLen
  const mismatch = pw2.length > 0 && pw2 !== pw
  const activate = async () => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      if (REAL_AUTH) {
        // The API does not sign in here: the person signs in with the two steps, which also proves the new password.
        await activateAccount(token, { password: pw, code, pledgeVersion: info.data?.pledgeVersion ?? 1 })
        return router.replace('/login?kich-hoat=1')
      }
      const me = await api.activate(token, pw, code)
      persist(me)
      router.replace(homeFor(me))
    } catch (e) {
      const m =
        e instanceof BffError
          ? (REAL_ERROR[e.details[0] ?? ''] ??
            (e.status === 404
              ? 'Liên kết đã hết hạn hoặc đã được dùng. Nhờ quản trị gửi lại lời mời.'
              : e.status === 429
                ? 'Nhập sai mã quá nhiều lần. Nhờ quản trị gửi lại lời mời.'
                : 'Không kích hoạt được. Thử lại.'))
          : (e as Error).message
      setError(m)
      if (m.startsWith('Mã')) setStep(1) // wrong TOTP: send them back to the code field
      setBusy(false)
    }
  }

  return (
    <AuthCard>
      <YStack gap={12}>
        <XStack gap={6} alignItems="center" aria-label={`Bước ${step + 1} trên 3`}>
          {titles.map((t, i) => (
            <YStack
              key={t}
              width={i === step ? 20 : 8}
              height={8}
              borderRadius={9999}
              backgroundColor={i <= step ? '$brand' : '$lineStrong'}
            />
          ))}
          <Caption marginLeft={4}>Bước {step + 1}/3</Caption>
        </XStack>
        <Title aria-level={1} fontSize="$5" lineHeight="$5">
          {titles[step]}
        </Title>
        {error && <Notice text={error} onClose={() => setError(undefined)} />}

        {step === 0 && (
          <>
            <XStack rowGap={12} flexWrap="wrap">
              {(
                [
                  ['Họ tên', info.data.name],
                  ['Tên đăng nhập', info.data.username],
                  ['Vai trò', roleLabel[info.data.role]],
                  ['Người mời', info.data.invitedBy],
                ] as const
              ).map(([label, v]) =>
                v ? (
                  <YStack key={label} width="50%" paddingRight={12}>
                    <Field label={label}>{v}</Field>
                  </YStack>
                ) : null,
              )}
            </XStack>
            <TextField
              label="Mật khẩu mới"
              value={pw}
              onChangeText={setPw}
              secure
              autoComplete="new-password"
              hint="Ít nhất 12 ký tự"
              error={short ? `Mật khẩu cần ít nhất ${authPolicy.pwMinLen} ký tự.` : undefined}
            />
            <TextField
              label="Nhập lại mật khẩu"
              value={pw2}
              onChangeText={setPw2}
              secure
              autoComplete="new-password"
              error={mismatch ? 'Hai mật khẩu chưa giống nhau.' : undefined}
              onSubmit={() => pw.length >= authPolicy.pwMinLen && pw === pw2 && setStep(1)}
            />
            <Btn onPress={() => setStep(1)} disabled={pw.length < authPolicy.pwMinLen || pw !== pw2}>
              Tiếp tục
            </Btn>
          </>
        )}

        {step === 1 && (
          <>
            <Caption>
              Quét mã bằng ứng dụng xác thực (Google Authenticator, Microsoft Authenticator…), rồi nhập mã 6 số.
            </Caption>
            {/* shortcut: no QR renderer in the repo yet (a dependency to approve); the key and the otpauth link do the same. */}
            <YStack
              display={REAL_AUTH ? 'none' : 'flex'}
              width={160}
              height={160}
              alignSelf="center"
              borderWidth={2}
              borderStyle="dashed"
              borderColor="$lineStrong"
              borderRadius={12}
              alignItems="center"
              justifyContent="center"
            >
              <Caption>Mã QR</Caption>
            </YStack>
            <Caption>
              {REAL_AUTH ? 'Nhập khóa này vào ứng dụng' : 'Hoặc nhập khóa thủ công'}:{' '}
              <Num scale="small">{info.data.key}</Num>
            </Caption>
            {info.data.otpauthUri && (
              <Caption>
                Trên điện thoại: <a href={info.data.otpauthUri}>mở bằng ứng dụng xác thực</a>
              </Caption>
            )}
            <TextField
              label="Mã xác thực"
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
              inputMode="numeric"
              tabular
              maxLength={6}
              autoComplete="one-time-code"
              hint={showDemo && !REAL_AUTH ? `Mã thử: ${demo.totp}` : undefined}
              onSubmit={() => code.length === 6 && setStep(2)}
            />
            <Btn onPress={() => setStep(2)} disabled={code.length !== 6}>
              Tiếp tục
            </Btn>
            <Btn tone="quiet" size="sm" alignSelf="flex-start" marginLeft={-12} onPress={() => setStep(0)}>
              Quay lại
            </Btn>
          </>
        )}

        {step === 2 && (
          <>
            <Caption>
              Dữ liệu người bệnh chỉ dùng cho việc điều trị. Không chụp màn hình, không chia sẻ tài khoản, đăng xuất khi
              rời máy.
            </Caption>
            <Checkbox checked={pledge} onChange={setPledge} label="Tôi cam kết bảo mật thông tin người bệnh" />
            {/* The account signs in straight after; this is the last place the username is shown. */}
            <Notice
              tone="info"
              text={
                <>
                  Lần sau đăng nhập bằng tên <Num scale="small">{info.data.username}</Num> và mật khẩu vừa đặt.
                </>
              }
            />
            <Btn onPress={activate} disabled={!pledge || busy}>
              {busy ? 'Đang kích hoạt…' : 'Kích hoạt tài khoản'}
            </Btn>
            <Btn tone="quiet" size="sm" alignSelf="flex-start" marginLeft={-12} onPress={() => setStep(1)}>
              Quay lại
            </Btn>
          </>
        )}
      </YStack>
    </AuthCard>
  )
}
