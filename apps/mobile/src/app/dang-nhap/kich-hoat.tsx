import { api, fmt } from '@gan/core'
import { Body, Btn, Caption, Checkbox, Disclosure, Notice, Surface, useMe, useQuery } from '@gan/ui'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { YStack } from 'tamagui'
import { ConsentRows } from '@/lib/ConsentRows'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { nextRoute } from '@/lib/session'

// [mock] Invented notice text; the hospital's legal team owns the real one and its version.
const NOTICE_VERSION = 'TB-2026.1'
const summary = (guardian: boolean) =>
  guardian
    ? [
        'Khoa lưu thông tin sức khỏe của bé: kết quả xét nghiệm, thuốc, triệu chứng và tin nhắn gia đình gửi qua ứng dụng.',
        'Chỉ nhóm bác sĩ, điều dưỡng điều trị và người nhà được cho phép mới xem được hồ sơ của bé.',
        'Bạn đồng ý thay cho bé với tư cách cha mẹ hoặc người giám hộ, và rút lại các đồng ý không bắt buộc bất cứ lúc nào trong Hồ sơ, mục Quyền riêng tư.',
      ]
    : [
        'Khoa lưu thông tin sức khỏe, kết quả xét nghiệm, thuốc, triệu chứng và tin nhắn bạn gửi qua ứng dụng.',
        'Chỉ nhóm bác sĩ, điều dưỡng điều trị và người nhà được bạn cho phép mới xem được hồ sơ.',
        'Bạn rút lại các đồng ý không bắt buộc bất cứ lúc nào trong Hồ sơ, mục Quyền riêng tư.',
      ]
const full = [
  'Mục đích: theo dõi điều trị bệnh gan, chuẩn bị và theo dõi sau ghép gan, liên lạc giữa gia đình và khoa.',
  'Dữ liệu được lưu trên máy chủ của bệnh viện tại Việt Nam, giữ theo thời hạn lưu hồ sơ bệnh án.',
  'Mỗi lần nhân viên mở hồ sơ đều được ghi nhật ký. Truy cập khẩn cấp ngoài nhóm điều trị được trưởng khoa xem lại.',
  'Đọc tài liệu bằng AI: chỉ dùng để gợi ý số liệu; điều dưỡng hoặc bác sĩ kiểm tra trước khi lưu. Không đồng ý thì nhân viên nhập tay.',
  'Nghiên cứu: chỉ dùng dữ liệu đã bỏ tên, theo đề cương được hội đồng đạo đức duyệt.',
  'Bạn có quyền xem, yêu cầu sửa và nhận bản sao dữ liệu. Liên hệ quầy điều dưỡng hoặc bộ phận bảo vệ dữ liệu của bệnh viện.',
]

export default function Consent() {
  const me = useMe()
  const [ai, setAi] = useState(false)
  const [research, setResearch] = useState(false)
  const [childAgreed, setChildAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const records = useQuery(() => api.myRecords(), [me?.id])

  if (!me || me.kind !== 'patient') return <Redirect href="/" />

  // A child old enough to understand (7 or over) is asked too, through the parent.
  // Every linked record is a child in guardian care: the parent consents on the child's behalf.
  const guardian = !!records.data?.length && records.data.every((r) => r.link.basis === 'guardian')
  const askChild = records.data?.some((r) => r.link.basis === 'guardian' && fmt.ageMonths(r.patient.dob) >= 84) ?? false

  const accept = async () => {
    setBusy(true)
    setError(undefined)
    try {
      const next = await api.acceptNotice({ aiReading: ai, research, childAgreed: askChild ? childAgreed : undefined })
      router.replace(nextRoute(next))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Page bottomSpace={32}>
      <ScreenHeader title="Đồng ý sử dụng" description={`Đọc nhanh cách khoa dùng thông tin của ${guardian ? 'bé' : 'bạn'}, rồi chọn.`} />

      <Surface padding={16} gap={10}>
        {summary(guardian).map((s) => (
          <Body key={s} small>
            {s}
          </Body>
        ))}
        <Disclosure label="Xem đầy đủ">
          <YStack gap={8}>
            {full.map((s) => (
              <Body key={s} small muted>
                {s}
              </Body>
            ))}
            <Caption>Phiên bản {NOTICE_VERSION}</Caption>
          </YStack>
        </Disclosure>
      </Surface>

      <ConsentRows
        value={{ care: true, aiReading: ai, research }}
        onChange={(k, v) => (k === 'aiReading' ? setAi(v) : setResearch(v))}
        disabled={busy}
      />

      {askChild && <Checkbox checked={childAgreed} onChange={setChildAgreed} label="Tôi đã giải thích và con đồng ý" disabled={busy} />}
      {records.error ? <Notice text={records.error} onRetry={records.reload} /> : null}
      {error ? <Notice text={error} /> : null}

      <YStack gap={8}>
        <Btn height={48} onPress={accept} disabled={busy || records.loading}>
          {busy ? 'Đang lưu' : 'Đồng ý và tiếp tục'}
        </Btn>
        <Btn tone="quiet" height={48} onPress={() => api.logout()}>
          Để sau, đăng xuất
        </Btn>
      </YStack>
    </Page>
  )
}
