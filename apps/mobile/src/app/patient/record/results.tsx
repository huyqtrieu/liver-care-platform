import {
  api,
  docKindLabel,
  fmt,
  labMeta,
  labStatus,
  labValueText,
  type MedicalDocument,
  scoreKind,
} from '@liver-care/core'
import {
  Body,
  Btn,
  Caption,
  EmptyState,
  elevation,
  flagMark,
  Notice,
  Num,
  Pill,
  SkeletonList,
  type Tint,
  useQuery,
} from '@liver-care/ui'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { XStack, YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { useCan, usePid } from '@/lib/session'

type Doc = MedicalDocument & { blocked?: boolean }

const status: Record<MedicalDocument['ai'], { text: string; tint: Tint }> = {
  none: { text: 'Khoa đã nhận', tint: 'neutral' },
  reading: { text: 'Khoa đã nhận, đang đọc', tint: 'brand' },
  extracted: { text: 'Đang chờ khoa duyệt', tint: 'caution' },
  approved: { text: 'Đã lưu vào hồ sơ', tint: 'stable' },
  rejected: { text: 'Cần gửi lại', tint: 'danger' },
}
// A wrong-person sheet waits for a staff check; the family never sees the other person's name.
const blockedStatus = { text: 'Đang chờ khoa kiểm tra', tint: 'caution' } as const
const resent = { text: 'Không dùng, đã gửi lại', tint: 'neutral' } as const

/** Needs action first, then in progress, then saved. */
const rank = (d: Doc, superseded: boolean) => (d.ai === 'rejected' ? (superseded ? 2 : 0) : d.ai === 'approved' ? 2 : 1)

const sheetDay = (d: Doc) => d.sheetDate ?? (d.ai === 'approved' ? d.at : undefined)

function DocRow({
  d,
  first,
  adult,
  superseded,
  canUpload,
}: {
  d: Doc
  first: boolean
  adult: boolean
  superseded: boolean
  canUpload: boolean
}) {
  const s =
    d.ai === 'extracted' && d.blocked ? blockedStatus : d.ai === 'rejected' && superseded ? resent : status[d.ai]
  const approved = d.ai === 'approved'
  return (
    <YStack paddingHorizontal={16} paddingVertical={14} gap={6} borderTopWidth={first ? 0 : 1} borderTopColor="$line">
      <YStack gap={2}>
        <Body strong>{d.title}</Body>
        <Caption>
          {/* The sheet date counts only once staff confirmed it; before that, say when it was sent. */}
          {docKindLabel[d.kind]},{' '}
          {sheetDay(d) ? `làm ngày ${fmt.date(sheetDay(d)!)}` : `gửi ngày ${fmt.date(d.uploadedAt)}`}
        </Caption>
      </YStack>
      <XStack>
        <Pill tint={s.tint}>{s.text}</Pill>
      </XStack>

      {/* The doctor's conclusion is what the family needs most, so it leads. */}
      {d.conclusion && (
        <YStack
          gap={2}
          paddingTop={4}
          borderLeftWidth={3}
          borderLeftColor={d.ai === 'rejected' ? '$danger' : '$brand'}
          paddingLeft={10}
        >
          <Caption>{d.ai === 'rejected' ? 'Lý do' : `Hướng điều trị tiếp, ${d.reviewedBy ?? 'khoa'}`}</Caption>
          <Body small>{d.conclusion}</Body>
        </YStack>
      )}
      {d.ai === 'rejected' && !superseded && canUpload && (
        <Btn
          tone="secondary"
          size="sm"
          alignSelf="flex-start"
          onPress={() => router.push(`/patient/record/upload?kind=${d.kind}`)}
        >
          Chụp lại
        </Btn>
      )}
      {/* AI values reach the family only after staff confirm them. Slip order, as on the paper. */}
      {approved && d.extracted?.labs.length ? (
        <YStack gap={4} paddingTop={4}>
          {d.extracted.labs.map((l) => {
            const flag = labStatus(l.key, { ...l, at: d.at }, adult)
            const mark = flag && flagMark[flag]
            return (
              <XStack key={l.key} justifyContent="space-between">
                <Body small>{labMeta[l.key].label}</Body>
                <Num
                  scale="small"
                  tone={flag ? 'danger' : undefined}
                  fontWeight={flag ? '600' : undefined}
                  aria-label={mark ? `${labValueText(l.key, l)}, ${mark.word}` : undefined}
                >
                  {labValueText(l.key, l)}
                  {mark ? ` ${mark.sign}` : ''}
                </Num>
              </XStack>
            )
          })}
        </YStack>
      ) : null}
      {approved && d.extracted?.findings && (
        <Body small muted>
          {d.extracted.findings}
        </Body>
      )}
    </YStack>
  )
}

export default function Results() {
  const pid = usePid()
  const canUpload = useCan('document:upload')
  const sent = useLocalSearchParams<{ 'da-gui'?: string }>()['da-gui']
  const [sentOpen, setSentOpen] = useState(true)
  const q = useQuery(() => api.documents(pid), [pid])
  // Only for the reference ranges: adults (MELD band) are flagged against adult ranges.
  const patient = useQuery(() => api.patient(pid), [pid])
  const adult = !!patient.data && scoreKind(patient.data) === 'MELD'
  const reading = q.data?.some((d) => d.ai === 'reading')
  // A rejected result stops asking for action once a newer one of the same kind was sent.
  const superseded = (d: Doc) =>
    d.ai === 'rejected' && !!q.data?.some((o) => o.kind === d.kind && o.uploadedAt > d.uploadedAt)
  const rows = q.data && [...q.data].sort((a, b) => rank(a, superseded(a)) - rank(b, superseded(b)))

  // Refresh when coming back from the upload screen.
  useFocusEffect(useCallback(() => q.reload(), [q.reload]))
  // Poll while the AI is still reading something.
  useEffect(() => {
    if (!reading) return
    const t = setInterval(q.reload, 2000)
    return () => clearInterval(t)
  }, [reading, q.reload])

  return (
    <Page>
      <ScreenHeader
        back="Hồ sơ"
        title="Kết quả xét nghiệm và hình ảnh"
        description="Nhân viên y tế duyệt trước khi lưu vào hồ sơ"
      />
      {canUpload && <Btn onPress={() => router.push('/patient/record/upload')}>Chụp hoặc tải kết quả</Btn>}
      {!!sent && sentOpen && (
        <Notice
          tone="info"
          text={`Đã gửi ${sent} trang. Khoa sẽ kiểm tra trước khi lưu.`}
          onClose={() => setSentOpen(false)}
        />
      )}
      {q.error && <Notice text={q.error} onRetry={q.reload} />}

      <YStack
        borderWidth={1}
        borderColor="$line"
        borderRadius={22}
        boxShadow={elevation.card}
        overflow="hidden"
        backgroundColor="$surface"
      >
        {!rows ? (
          <SkeletonList rows={3} label="Đang tải kết quả" />
        ) : !rows.length ? (
          <EmptyState
            title="Chưa có kết quả nào"
            body="Kết quả xét nghiệm, siêu âm, nội soi bạn tải lên hoặc khoa thêm vào sẽ hiện ở đây."
            action={
              canUpload
                ? { label: 'Chụp kết quả đầu tiên', onPress: () => router.push('/patient/record/upload') }
                : undefined
            }
          />
        ) : (
          rows.map((d, i) => (
            <DocRow key={d.id} d={d} first={i === 0} adult={adult} superseded={superseded(d)} canUpload={canUpload} />
          ))
        )}
      </YStack>
    </Page>
  )
}
