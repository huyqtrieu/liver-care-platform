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
import { persist } from '@/lib/demoSession'

const showDemo = process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO === '1'
const titles = ['Đặt mật khẩu', 'Cài xác thực hai bước', 'Cam kết bảo mật'] as const

export default function ActivatePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const info = useQuery(() => api.inviteInfo(token), [token])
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
      const me = await api.activate(token, pw, code)
      persist(me)
      router.replace(homeFor(me))
    } catch (e) {
      const m = (e as Error).message
      setError(m)
      if (m.startsWith('Mã')) setStep(1) // wrong TOTP: send them back to the code field
      setBusy(false)
    }
  }

  return (
    <AuthCard>
      <YStack gap={14}>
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
          <Caption marginLeft={4}>
            Bước <Num scale="small">{step + 1}</Num>/<Num scale="small">3</Num>
          </Caption>
        </XStack>
        <Title aria-level={1} fontSize="$5" lineHeight="$5">
          {titles[step]}
        </Title>
        {error && <Notice text={error} onClose={() => setError(undefined)} />}

        {step === 0 && (
          <>
            <XStack gap={16} flexWrap="wrap">
              <Field label="Họ tên">{info.data.name}</Field>
              <Field label="Tên đăng nhập">
                <Num>{info.data.username}</Num>
              </Field>
              <Field label="Vai trò">{roleLabel[info.data.role]}</Field>
              <Field label="Người mời">{info.data.invitedBy}</Field>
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
            {/* [mock] placeholder; [backend] a per-user TOTP secret rendered as a QR code. */}
            <YStack
              width={160}
              height={160}
              alignSelf="center"
              borderWidth={2}
              borderStyle="dashed"
              borderColor="$lineStrong"
              borderRadius={14}
              alignItems="center"
              justifyContent="center"
            >
              <Caption>Mã QR</Caption>
            </YStack>
            <Caption>
              Hoặc nhập khóa thủ công: <Num scale="small">{demo.inviteKey}</Num>
            </Caption>
            <TextField
              label="Mã xác thực"
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
              inputMode="numeric"
              tabular
              maxLength={6}
              autoComplete="one-time-code"
              hint={showDemo ? `Mã thử: ${demo.totp}` : undefined}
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
