import { api, consentGate, consentPolicy, contacts, fmt } from '@liver-care/core'
import { Body, Btn, Caption, Checkbox, Disclosure, Notice, Surface, useMe, useQuery } from '@liver-care/ui'
import { Redirect, router } from 'expo-router'
import { Phone } from 'lucide-react-native'
import { useState } from 'react'
import { Linking } from 'react-native'
import { YStack } from 'tamagui'
import { me as fetchMe, logout as realLogout } from '@/lib/api/auth'
import { REAL_API } from '@/lib/api/mode'
import { consentRecord, myRecords } from '@/lib/api/records'
import { ConsentRows } from '@/lib/ConsentRows'
import { Page } from '@/lib/Page'
import { adopt } from '@/lib/realSession'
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
  'Bạn có quyền xem, yêu cầu sửa và nhận bản sao dữ liệu. Liên hệ quầy điều dưỡng hoặc bộ phận bảo vệ dữ liệu của bệnh viện.',
]

export default function Consent() {
  return REAL_API ? <RealConsent /> : <MockConsent />
}

/**
 * Real API (M2-L5 + L17): the records come from `GET /v1/me/records`; each record that needs it is asked and saved on
 * its own (`POST /v1/me/records/:id/consents`), so an interrupted loop resumes with what is left. Then the app.
 */
function RealConsent() {
  const records = useQuery(() => myRecords(), [])
  const [ai, setAi] = useState(false)
  const [childAgreed, setChildAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const pending = records.data?.data.filter((r) => r.consentNeeded) ?? []
  const record = pending[0]
  const guardian = record?.basis === 'guardian'
  const askChild = !!record && guardian && fmt.ageMonths(record.dob) >= consentPolicy.childOpinionMinMonths

  const enter = async () => {
    const me = await adopt(await fetchMe())
    if (me) router.replace(nextRoute(me))
  }
  const accept = async () => {
    if (!record) return
    setBusy(true)
    setError(undefined)
    try {
      await consentRecord(record.patientId, {
        noticeVersion: NOTICE_VERSION,
        aiReading: ai,
        childAgreed: askChild ? childAgreed : undefined,
      })
      setAi(false)
      setChildAgreed(false)
      if (pending.length <= 1) await enter()
      else records.reload()
    } catch {
      setError('Không lưu được đồng ý cho hồ sơ này. Thử lại, hoặc mở hồ sơ đã đồng ý.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page bottomSpace={32}>
      <ScreenHeader
        title="Đồng ý sử dụng"
        description={
          record
            ? `${pending.length > 1 ? `Hồ sơ ${record.name} (còn ${pending.length}). ` : ''}Đọc nhanh cách khoa dùng thông tin của ${guardian ? 'bé' : 'bạn'}, rồi chọn.`
            : 'Đang tải hồ sơ…'
        }
      />
      <Surface padding={16} gap={10}>
        {summary(guardian).map((t) => (
          <Body key={t} small>
            {t}
          </Body>
        ))}
        <Disclosure label="Xem đầy đủ">
          <YStack gap={8}>
            {full.map((t) => (
              <Body key={t} small muted>
                {t}
              </Body>
            ))}
            <Caption>Phiên bản {NOTICE_VERSION}</Caption>
          </YStack>
        </Disclosure>
      </Surface>
      <ConsentRows
        value={{ care: true, aiReading: ai, research: false }}
        onChange={(k, v) => k === 'aiReading' && setAi(v)}
        disabled={busy}
      />
      {askChild && (
        <Checkbox
          checked={childAgreed}
          onChange={setChildAgreed}
          label="Tôi đã giải thích và con đồng ý"
          disabled={busy}
        />
      )}
      {records.error ? <Notice text={records.error} onRetry={records.reload} /> : null}
      {error ? <Notice text={error} /> : null}
      <YStack gap={8}>
        <Btn onPress={accept} disabled={busy || !record}>
          {busy ? 'Đang lưu' : 'Đồng ý và tiếp tục'}
        </Btn>
        {error && pending.length < (records.data?.data.length ?? 0) ? (
          // One record failing never keeps the family out of a record already consented.
          <Btn tone="secondary" onPress={enter}>
            Mở hồ sơ đã đồng ý
          </Btn>
        ) : null}
        <Btn tone="quiet" onPress={() => realLogout().then(() => router.replace('/'))}>
          Để sau, đăng xuất
        </Btn>
      </YStack>
      <CallDepartment />
    </Page>
  )
}

/** HZ-59: help never waits for the consent. */
function CallDepartment() {
  return (
    <YStack gap={8}>
      <Caption>Trẻ có dấu hiệu nặng? Gọi khoa ngay, không cần đồng ý trước.</Caption>
      <Btn tone="danger" icon={Phone} onPress={() => Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`)}>
        {`Gọi khoa ${contacts.department}`}
      </Btn>
    </YStack>
  )
}

function MockConsent() {
  const me = useMe()
  const [ai, setAi] = useState(false)
  const [childAgreed, setChildAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const records = useQuery(() => api.myRecords(), [me?.id])

  if (me?.kind !== 'patient') return <Redirect href="/" />

  // GAP-05 (M2-L17): one record at a time, the chosen one first. Each answer is saved before the next question, so an
  // interrupted loop resumes with the records left.
  const gate = consentGate({ pending: me.consentPending ?? [], selectedId: me.patientId })
  if (gate.kind === 'open') return <Redirect href={nextRoute(me)} />
  const pid = gate.queue[0]
  const total = (me.consentPending ?? []).length
  const record = records.data?.find((r) => r.patient.id === pid)
  const guardian = record?.link.basis === 'guardian'
  // A child old enough to understand is asked too, through the parent (age from config, prototype value).
  const askChild = !!record && guardian && fmt.ageMonths(record.patient.dob) >= consentPolicy.childOpinionMinMonths
  const others = me.links.some((l) => !(me.consentPending ?? []).includes(l.patientId))

  const accept = async () => {
    setBusy(true)
    setError(undefined)
    try {
      const next = await api.consentRecord(pid, { aiReading: ai, childAgreed: askChild ? childAgreed : undefined })
      setAi(false)
      setChildAgreed(false)
      setBusy(false)
      if (!next.consentPending?.length) router.replace(nextRoute(next))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Page bottomSpace={32}>
      <ScreenHeader
        title="Đồng ý sử dụng"
        description={
          record
            ? `${total > 1 ? `Hồ sơ ${record.patient.name} (còn ${total}). ` : ''}Đọc nhanh cách khoa dùng thông tin của ${guardian ? 'bé' : 'bạn'}, rồi chọn.`
            : 'Đọc nhanh cách khoa dùng thông tin, rồi chọn.'
        }
      />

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
        value={{ care: true, aiReading: ai, research: false }}
        onChange={(k, v) => k === 'aiReading' && setAi(v)}
        disabled={busy}
      />

      {askChild && (
        <Checkbox
          checked={childAgreed}
          onChange={setChildAgreed}
          label="Tôi đã giải thích và con đồng ý"
          disabled={busy}
        />
      )}
      {records.error ? <Notice text={records.error} onRetry={records.reload} /> : null}
      {error ? <Notice text={error} /> : null}
      {error && others ? (
        // One record failing never keeps the family out of a record already consented.
        <Btn tone="secondary" onPress={() => router.replace('/login/select-record')}>
          Mở hồ sơ khác
        </Btn>
      ) : null}

      <YStack gap={8}>
        <Btn onPress={accept} disabled={busy || records.loading}>
          {busy ? 'Đang lưu' : 'Đồng ý và tiếp tục'}
        </Btn>
        <Btn tone="quiet" onPress={() => api.logout()}>
          Để sau, đăng xuất
        </Btn>
      </YStack>
      {/* HZ-59: help never waits for the consent. */}
      <YStack gap={8}>
        <Caption>Trẻ có dấu hiệu nặng? Gọi khoa hoặc xem hướng dẫn khẩn cấp ngay, không cần đồng ý trước.</Caption>
        <Btn
          tone="danger"
          icon={Phone}
          onPress={() => Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`)}
        >
          {`Gọi khoa ${contacts.department}`}
        </Btn>
        {me.patientId === pid && (
          <Btn tone="secondary" onPress={() => router.push('/patient/record/emergency')}>
            Hướng dẫn khẩn cấp
          </Btn>
        )}
      </YStack>
    </Page>
  )
}
