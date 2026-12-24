import { api, fmt, type Patient } from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  Disclosure,
  Heading,
  Notice,
  Num,
  Pill,
  Skeleton,
  StepList,
  Surface,
  TextField,
  useOptimistic,
  useQuery,
} from '@liver-care/ui'
import { router } from 'expo-router'
import { useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'
import { isChild, isSelf, who, whoTitle } from '@/lib/who'

// Patient side: plain step names instead of the staff jargon.
const plainSteps = (steps: Patient['transplant']) => steps.map((s) => ({ ...s, title: s.patientTitle ?? s.title }))
const donorStatus = { dangDanhGia: 'Đang đánh giá', phuHop: 'Phù hợp để hiến', khongPhuHop: 'Không phù hợp' } as const

export default function Transplant() {
  const pid = usePid()
  const q = useQuery(() => api.patient(pid), [pid])
  const canConsult = useCan('consult:request')
  const opt = useOptimistic(q.data, q.setData as (p: Patient) => void)
  const p = q.data
  const [note, setNote] = useState('')

  const request = () => {
    if (!p) return
    const text = note.trim()
    opt.run({ ...p, consultRequest: { at: new Date().toISOString(), note: text, status: 'moi' } }, () =>
      api.requestConsult(p.id, text),
    )
  }

  if (!p) {
    return (
      <Page>
        <ScreenHeader back="Hồ sơ" title="Ghép gan" description="Đang tải tiến độ" />
        <Skeleton height={280} borderRadius={16} />
      </Page>
    )
  }

  const active = p.transplant.find((s) => s.status === 'active')
  const done = p.transplant.filter((s) => s.status === 'done').length
  const missing = p.transplant.flatMap((s) => s.missing ?? [])
  const self = isSelf(p)

  // After the operation the preparation checklist is history; follow-up visits and labs matter now.
  if (p.transplantedAt) {
    const day = Math.floor((Date.now() - new Date(p.transplantedAt).getTime()) / 86400_000)
    return (
      <Page>
        <ScreenHeader back="Hồ sơ" title="Ghép gan" description="Theo dõi sau ghép" />
        <Surface padding={16} gap={12}>
          <YStack gap={2}>
            <Body strong>Đã ghép gan ngày {fmt.date(p.transplantedAt)}</Body>
            <Body muted>
              Ngày thứ{' '}
              <Num scale="body" color="$inkMuted">
                {day}
              </Num>{' '}
              sau ghép
            </Body>
            {p.donor && (
              <Caption>
                Người hiến: {p.donor.name} ({p.donor.relation.toLowerCase()})
              </Caption>
            )}
          </YStack>
          <XStack gap={8} flexWrap="wrap">
            <Btn tone="quiet" size="sm" onPress={() => router.push('/patient/record/appointments')}>
              Lịch hẹn
            </Btn>
            <Btn tone="quiet" size="sm" onPress={() => router.push('/patient/record/results')}>
              Kết quả xét nghiệm
            </Btn>
          </XStack>
        </Surface>
        {p.transplant.length > 0 && (
          <Disclosure label={`Các bước chuẩn bị đã qua (${done}/${p.transplant.length})`}>
            <StepList steps={plainSteps(p.transplant)} />
          </Disclosure>
        )}
      </Page>
    )
  }

  return (
    <Page onRefresh={q.refresh}>
      <ScreenHeader back="Hồ sơ" title="Ghép gan" />
      {q.error && <Notice text={q.error} onRetry={q.reload} />}
      {opt.error && <Notice text={`${opt.error} Đăng ký tư vấn chưa được gửi.`} onClose={opt.clearError} />}

      {!p.transplant.length ? (
        p.consultRequest ? (
          <Surface padding={16} gap={8}>
            <Heading>{p.consultRequest.status === 'moi' ? 'Đã gửi đăng ký tư vấn' : 'Khoa đã liên hệ'}</Heading>
            <Body muted>
              {p.consultRequest.status === 'moi'
                ? `Gửi lúc ${fmt.time(p.consultRequest.at)} ${fmt.date(p.consultRequest.at)}. Điều dưỡng điều phối ghép sẽ gọi số ${p.caregiver.phone} để hẹn buổi tư vấn.`
                : 'Lịch tư vấn sẽ hiện trong mục Lịch hẹn.'}
            </Body>
            <Btn
              tone="secondary"
              size="sm"
              alignSelf="flex-start"
              onPress={() => router.push('/patient/record/appointments')}
            >
              Xem lịch hẹn
            </Btn>
          </Surface>
        ) : (
          <YStack gap={16}>
            <Body>
              {self
                ? `Nếu ${who(p)} muốn tìm hiểu về ghép gan, đăng ký để bác sĩ tư vấn: lợi ích, nguy cơ, chi phí và ai có thể hiến gan.`
                : `Nếu gia đình muốn tìm hiểu về ghép gan cho ${who(p)}, đăng ký để bác sĩ tư vấn: lợi ích, nguy cơ, chi phí và ai có thể hiến gan.`}
            </Body>
            {canConsult && (
              <>
                <TextField
                  label={self ? `${whoTitle(p)} muốn hỏi gì (không bắt buộc)` : 'Gia đình muốn hỏi gì (không bắt buộc)'}
                  value={note}
                  onChangeText={setNote}
                  multiline
                  placeholder={
                    isChild(p)
                      ? 'Ví dụ: bố có thể hiến gan, muốn biết cần làm xét nghiệm gì.'
                      : 'Ví dụ: vợ hoặc em trai có thể hiến gan, cần làm xét nghiệm gì?'
                  }
                />
                <Btn onPress={request}>Đăng ký nghe tư vấn ghép gan</Btn>
                <Caption>
                  {self
                    ? 'Đăng ký không ràng buộc. Có thể dừng bất cứ lúc nào.'
                    : 'Đăng ký không ràng buộc. Gia đình có thể dừng bất cứ lúc nào.'}
                </Caption>
              </>
            )}
          </YStack>
        )
      ) : (
        <>
          {/* Where we are now, then what is still missing, then the full sequence. */}
          <YStack gap={4}>
            <Caption>
              Đã xong{' '}
              <Num scale="small" fontSize="$1" color="$inkMuted">
                {done}
              </Num>
              /
              <Num scale="small" fontSize="$1" color="$inkMuted">
                {p.transplant.length}
              </Num>{' '}
              bước
            </Caption>
            <Heading fontSize="$5" lineHeight="$5">
              {active ? active.title : 'Đã hoàn tất chuẩn bị'}
            </Heading>
          </YStack>

          {missing.length > 0 && (
            <Surface padding={16} gap={8} borderColor="$caution" backgroundColor="$cautionSoft">
              <Body strong color="$caution">
                Hồ sơ còn thiếu
              </Body>
              {missing.map((m) => (
                <Body key={m} small>
                  {m}
                </Body>
              ))}
              <Btn
                tone="secondary"
                size="sm"
                alignSelf="flex-start"
                onPress={() => router.push('/patient/record/upload')}
              >
                Tải kết quả lên
              </Btn>
            </Surface>
          )}

          {p.donor && (
            <Surface padding={16} gap={12}>
              <XStack justifyContent="space-between" alignItems="flex-start" gap={12}>
                <YStack flex={1} gap={2}>
                  <Caption>Người hiến</Caption>
                  <Body strong>
                    {p.donor.name} ({p.donor.relation.toLowerCase()})
                  </Body>
                  <Caption>
                    {/* Recipient's group beside the donor's, since the donor status depends on both. */}
                    Nhóm máu {p.donor.bloodGroup} ({who(p)} {p.bloodGroup}),{' '}
                    <Num scale="small" fontSize="$1" color="$inkMuted">
                      {p.donor.age}
                    </Num>{' '}
                    tuổi
                  </Caption>
                </YStack>
                <Pill
                  tint={
                    p.donor.status === 'phuHop' ? 'stable' : p.donor.status === 'khongPhuHop' ? 'danger' : 'neutral'
                  }
                >
                  {donorStatus[p.donor.status]}
                </Pill>
              </XStack>
              <Disclosure
                label={`Xem xét nghiệm, khám của người hiến (${p.donor.stepsDone.length}/${p.donor.stepsDone.length + p.donor.stepsLeft.length})`}
              >
                <YStack gap={4}>
                  {p.donor.stepsDone.map((s) => (
                    <Body key={s} small>
                      Đã xong: {s}
                    </Body>
                  ))}
                  {p.donor.stepsLeft.map((s) => (
                    <Body key={s} small muted>
                      Chưa làm: {s}
                    </Body>
                  ))}
                </YStack>
              </Disclosure>
            </Surface>
          )}

          {/* The active step and its missing items are shown above, so the full sequence is folded. */}
          <Disclosure label={`Các bước chuẩn bị (${done}/${p.transplant.length} đã xong)`}>
            <StepList steps={plainSteps(p.transplant)} />
          </Disclosure>
        </>
      )}
    </Page>
  )
}
