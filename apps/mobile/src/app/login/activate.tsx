import { api, consentGate, consentPolicy, contacts, fmt, type PatientLink } from '@liver-care/core'
import { Body, Btn, Caption, Checkbox, Disclosure, Notice, Surface, useMe, useQuery } from '@liver-care/ui'
import { Redirect, router } from 'expo-router'
import { Phone } from 'lucide-react-native'
import { type ReactNode, useState } from 'react'
import { Linking } from 'react-native'
import { YStack } from 'tamagui'
import { me as fetchMe, logout as realLogout } from '@/lib/api/auth'
import { REAL_API } from '@/lib/api/mode'
import { consentRecord, myRecords } from '@/lib/api/records'
import { ConsentRows } from '@/lib/ConsentRows'
import { Page } from '@/lib/Page'
import { adopt } from '@/lib/realSession'
import { clearReportReminders } from '@/lib/reportReminders'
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

type ConsentRecord = { name: string; dob: string; basis: PatientLink['basis'] }
type Answer = { aiReading: boolean; childAgreed: boolean }
const NO_ANSWER: Answer = { aiReading: false, childAgreed: false }

// A child old enough to understand is asked too, through the parent (age from config, prototype value).
const asksChild = (r?: ConsentRecord) =>
  r?.basis === 'guardian' && fmt.ageMonths(r.dob) >= consentPolicy.childOpinionMinMonths

export default function Consent() {
  return REAL_API ? <RealConsent /> : <MockConsent />
}

/** Notice, choices and buttons of one record (AF-14); the real and the mock screen only load and save. */
function ConsentForm({
  record,
  left,
  loadingText,
  answer,
  onAnswer,
  busy,
  disabled,
  loadError,
  onReload,
  error,
  aboveButtons,
  belowAccept,
  onAccept,
  onLater,
  children,
}: {
  record?: ConsentRecord
  /** Records still waiting, this one included. */
  left: number
  loadingText: string
  answer: Answer
  onAnswer: (a: Answer) => void
  busy: boolean
  /** Nothing to accept yet. */
  disabled: boolean
  loadError?: string
  onReload: () => void
  error?: string
  aboveButtons?: ReactNode
  belowAccept?: ReactNode
  onAccept: () => void
  onLater: () => void
  children: ReactNode
}) {
  const guardian = record?.basis === 'guardian'
  return (
    <Page bottomSpace={32}>
      <ScreenHeader
        title="Đồng ý sử dụng"
        description={
          record
            ? `${left > 1 ? `Hồ sơ ${record.name} (còn ${left}). ` : ''}Đọc nhanh cách khoa dùng thông tin của ${guardian ? 'bé' : 'bạn'}, rồi chọn.`
            : loadingText
        }
      />
      <Surface padding={16} gap={12}>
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
        value={{ care: true, aiReading: answer.aiReading, research: false }}
        onChange={(k, v) => k === 'aiReading' && onAnswer({ ...answer, aiReading: v })}
        disabled={busy}
      />
      {asksChild(record) && (
        <Checkbox
          checked={answer.childAgreed}
          onChange={(v) => onAnswer({ ...answer, childAgreed: v })}
          label="Tôi đã giải thích và con đồng ý"
          disabled={busy}
        />
      )}
      {loadError ? <Notice text={loadError} onRetry={onReload} /> : null}
      {error ? <Notice text={error} /> : null}
      {aboveButtons}
      <YStack gap={8}>
        <Btn onPress={onAccept} disabled={busy || disabled}>
          {busy ? 'Đang lưu' : 'Đồng ý và tiếp tục'}
        </Btn>
        {belowAccept}
        <Btn tone="quiet" onPress={onLater}>
          Để sau, đăng xuất
        </Btn>
      </YStack>
      {children}
    </Page>
  )
}

/**
 * Real API (M2-L5 + L17): the records come from `GET /v1/me/records`; each record that needs it is asked and saved on
 * its own (`POST /v1/me/records/:id/consents`), so an interrupted loop resumes with what is left. Then the app.
 */
function RealConsent() {
  const records = useQuery(() => myRecords(), [])
  const [answer, setAnswer] = useState(NO_ANSWER)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const pending = records.data?.data.filter((r) => r.consentNeeded) ?? []
  const record = pending[0]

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
        aiReading: answer.aiReading,
        childAgreed: asksChild(record) ? answer.childAgreed : undefined,
      })
      setAnswer(NO_ANSWER)
      if (pending.length <= 1) await enter()
      else records.reload()
    } catch {
      setError('Không lưu được đồng ý cho hồ sơ này. Thử lại, hoặc mở hồ sơ đã đồng ý.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsentForm
      record={record}
      left={pending.length}
      loadingText="Đang tải hồ sơ…"
      answer={answer}
      onAnswer={setAnswer}
      busy={busy}
      disabled={!record}
      loadError={records.error}
      onReload={records.reload}
      error={error}
      belowAccept={
        error && pending.length < (records.data?.data.length ?? 0) ? (
          // One record failing never keeps the family out of a record already consented.
          <Btn tone="secondary" onPress={enter}>
            Mở hồ sơ đã đồng ý
          </Btn>
        ) : null
      }
      onAccept={accept}
      onLater={() =>
        realLogout()
          .then(clearReportReminders)
          .then(() => router.replace('/'))
      }
    >
      <CallDepartment text="Trẻ có dấu hiệu nặng? Gọi khoa, xem hướng dẫn hoặc ghi triệu chứng ngay, không cần đồng ý trước.">
        <Btn tone="secondary" onPress={() => router.push('/login/emergency')}>
          Hướng dẫn khẩn cấp
        </Btn>
        <Btn tone="secondary" onPress={() => router.push('/login/report')}>
          Ghi triệu chứng
        </Btn>
      </CallDepartment>
    </ConsentForm>
  )
}

/** HZ-59: help never waits for the consent. */
function CallDepartment({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <YStack gap={8}>
      <Caption>{text}</Caption>
      <Btn tone="danger" icon={Phone} onPress={() => Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`)}>
        {`Gọi khoa ${contacts.department}`}
      </Btn>
      {children}
    </YStack>
  )
}

function MockConsent() {
  const me = useMe()
  const [answer, setAnswer] = useState(NO_ANSWER)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const records = useQuery(() => api.myRecords(), [me?.id])

  if (me?.kind !== 'patient') return <Redirect href="/" />

  // GAP-05 (M2-L17): one record at a time, the chosen one first. Each answer is saved before the next question, so an
  // interrupted loop resumes with the records left.
  const gate = consentGate({ pending: me.consentPending ?? [], selectedId: me.patientId })
  if (gate.kind === 'open') return <Redirect href={nextRoute(me)} />
  const pid = gate.queue[0]
  const found = records.data?.find((r) => r.patient.id === pid)
  const record = found && { name: found.patient.name, dob: found.patient.dob, basis: found.link.basis }
  const others = me.links.some((l) => !(me.consentPending ?? []).includes(l.patientId))

  const accept = async () => {
    setBusy(true)
    setError(undefined)
    try {
      const next = await api.consentRecord(pid, {
        aiReading: answer.aiReading,
        childAgreed: asksChild(record) ? answer.childAgreed : undefined,
      })
      setAnswer(NO_ANSWER)
      setBusy(false)
      if (!next.consentPending?.length) router.replace(nextRoute(next))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <ConsentForm
      record={record}
      left={(me.consentPending ?? []).length}
      loadingText="Đọc nhanh cách khoa dùng thông tin, rồi chọn."
      answer={answer}
      onAnswer={setAnswer}
      busy={busy}
      disabled={records.loading}
      loadError={records.error}
      onReload={records.reload}
      error={error}
      aboveButtons={
        error && others ? (
          // One record failing never keeps the family out of a record already consented.
          <Btn tone="secondary" onPress={() => router.replace('/login/select-record')}>
            Mở hồ sơ khác
          </Btn>
        ) : null
      }
      onAccept={accept}
      onLater={() => api.logout()}
    >
      <CallDepartment text="Trẻ có dấu hiệu nặng? Gọi khoa hoặc xem hướng dẫn khẩn cấp ngay, không cần đồng ý trước.">
        {me.patientId === pid && (
          <Btn tone="secondary" onPress={() => router.push('/patient/record/emergency')}>
            Hướng dẫn khẩn cấp
          </Btn>
        )}
      </CallDepartment>
    </ConsentForm>
  )
}
