'use client'

import {
  api,
  can,
  docKindLabel,
  fmt,
  type LabKey,
  labMeta,
  labRange,
  labStatus,
  labValueText,
  type MedicalDocument,
  type Patient,
} from '@liver-care/core'
import {
  Body,
  Caption,
  EmptyState,
  flagMark,
  Notice,
  Num,
  Pill,
  pressKeys,
  SectionHead,
  SkeletonList,
  Surface,
  type Tint,
  TrendChart,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { FileText, ScanText } from 'lucide-react-native'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { REAL_AUTH } from '@/lib/mode'
import { Intake } from '../intake/Intake'
import { refreshCounts } from '../Shell'
import { LabTable } from './LabTable'
import { RealDocuments } from './RealDocuments'

// Only these state pills carry a tint (scan spec §2).
const statusPill: Record<MedicalDocument['ai'], { label: string; tint: Tint }> = {
  none: { label: 'Chưa đọc', tint: 'neutral' },
  reading: { label: 'AI đang đọc', tint: 'brand' },
  extracted: { label: 'Cần duyệt', tint: 'caution' },
  approved: { label: 'Đã lưu', tint: 'stable' },
  rejected: { label: 'Đã yêu cầu gửi lại', tint: 'neutral' },
}

// Table (≈720px at md+) plus the 380px chart and gap; narrower and the chart stacks above.
const SIDE_BY_SIDE = 1114

export function ResultsTab({ patient, onChanged }: { patient: Patient; onChanged: () => void }) {
  const me = useMe()
  const docs = useQuery(() => api.documents(patient.id), [patient.id])
  const [openId, setOpenId] = useState<string>()
  const [lab, setLab] = useState<LabKey>('bilirubin')
  const [wide, setWide] = useState(false)
  const adult = fmt.isAdult(patient.dob)
  const range = labRange(lab, adult)
  const reading = docs.data?.some((d) => d.ai === 'reading')

  // Poll while a document is still being read.
  useEffect(() => {
    if (!reading) return
    const t = setTimeout(docs.reload, 1500)
    return () => clearTimeout(t)
  }, [reading, docs.data]) // eslint-disable-line react-hooks/exhaustive-deps
  // When reading finishes the doc joins the pending count: refresh the record's tab badge and the nav badge.
  const wasReading = useRef(false)
  useEffect(() => {
    if (wasReading.current && !reading) {
      onChanged()
      refreshCounts()
    }
    wasReading.current = !!reading
  }, [reading]) // eslint-disable-line react-hooks/exhaustive-deps

  const pending = docs.data?.filter((d) => d.ai === 'reading' || d.ai === 'extracted') ?? []
  const rest = docs.data?.filter((d) => d.ai !== 'reading' && d.ai !== 'extracted') ?? []

  return (
    <YStack gap={16}>
      {docs.error && !docs.data && <Notice text={docs.error} onRetry={docs.reload} />}
      {/* What needs review comes first; the review itself happens on its own page, next to the source image. */}
      {pending.length > 0 && (
        <YStack gap={12}>
          <SectionHead title="Tài liệu chờ duyệt" icon={ScanText} tint="neutral" count={pending.length} />
          <Surface overflow="hidden">
            {pending.map((d, i) => (
              <XStack
                key={d.id}
                minHeight={52}
                paddingHorizontal={14}
                paddingVertical={6}
                gap={12}
                alignItems="center"
                borderTopWidth={i ? 1 : 0}
                borderColor="$line"
                flexWrap="wrap"
              >
                <YStack flex={1} minWidth={200}>
                  <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$ink" numberOfLines={1}>
                    {d.title}
                  </Text>
                  <Caption numberOfLines={1}>
                    {docKindLabel[d.kind]} ·{' '}
                    <Num scale="small" fontSize="$1" lineHeight="$1" color="$inkMuted">
                      {fmt.date(d.sheetDate ?? d.at)}
                    </Num>
                  </Caption>
                </YStack>
                {d.reader === 'demo' && <Pill>Số liệu mẫu</Pill>}
                {d.blocked ? (
                  <Pill tint="danger">Sai người</Pill>
                ) : (
                  <Pill tint={statusPill[d.ai].tint}>{statusPill[d.ai].label}</Pill>
                )}
                <Link href={`/doctor/review/${d.id}`} style={{ textDecoration: 'none' }}>
                  <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$brand">
                    Mở để duyệt
                  </Text>
                </Link>
              </XStack>
            ))}
          </Surface>
        </YStack>
      )}

      {REAL_AUTH && <RealDocuments />}

      {/* Real mode reads sheets in RealDocuments only (GAP-20); the mock intake would file them under the mock record. */}
      {!REAL_AUTH && can(me, 'document:upload', patient) && (
        <Intake
          patientId={patient.id}
          onUploaded={() => {
            docs.reload()
            onChanged()
            refreshCounts()
          }}
        />
      )}

      {/* Chart first in the DOM: it stacks above the table when narrow, row-reverse puts it right when wide.
          Measured, not a breakpoint: the sidebar leaves too little room for both until ~1430px. */}
      <XStack
        flexDirection={wide ? 'row-reverse' : 'column'}
        gap={14}
        alignItems={wide ? 'flex-start' : 'stretch'}
        onLayout={(e) => setWide(e.nativeEvent.layout.width >= SIDE_BY_SIDE)}
      >
        <Surface
          padding={16}
          gap={8}
          width={wide ? 380 : undefined}
          flexShrink={0}
          position={wide ? ('sticky' as never) : 'relative'}
          top={wide ? 16 : undefined}
        >
          <Caption>
            {labMeta[lab].label}
            {labMeta[lab].unit ? ` (${labMeta[lab].unit})` : ''}
          </Caption>
          <TrendChart
            label={labMeta[lab].label}
            points={patient.labs[lab] ?? []}
            digits={labMeta[lab].digits}
            unit={labMeta[lab].unit}
            high={range.high}
            low={range.high === undefined ? range.low : undefined}
            height={160}
          />
        </Surface>
        <YStack flex={wide ? 1 : undefined} minWidth={wide ? 680 : undefined}>
          <LabTable labs={patient.labs} selected={lab} onSelect={setLab} adult={adult} />
        </YStack>
      </XStack>

      <YStack gap={12}>
        <SectionHead title="Tài liệu: xét nghiệm, siêu âm, nội soi" icon={FileText} tint="neutral" />
        <Surface overflow="hidden">
          {docs.loading && !docs.data ? (
            <SkeletonList rows={3} />
          ) : rest.length === 0 ? (
            <EmptyState
              title="Chưa có tài liệu"
              body="Kết quả do người bệnh, người nhà hoặc khoa tải lên sẽ hiện ở đây. AI đọc trước, nhân viên y tế duyệt rồi mới lưu vào hồ sơ."
            />
          ) : (
            rest.map((d, i) => (
              <YStack key={d.id} borderTopWidth={i ? 1 : 0} borderColor="$line">
                <XStack
                  role="button"
                  aria-expanded={openId === d.id}
                  tabIndex={0}
                  onPress={() => setOpenId(openId === d.id ? undefined : d.id)}
                  {...pressKeys(() => setOpenId(openId === d.id ? undefined : d.id))}
                  cursor="pointer"
                  padding={16}
                  gap={16}
                  alignItems="center"
                  backgroundColor={{ default: 'transparent', hover: '$paper' }}
                  flexWrap="wrap"
                >
                  <YStack flex={1} minWidth={220} gap={2}>
                    <Body strong>{d.title}</Body>
                    {d.conclusion && (
                      <Body small numberOfLines={openId === d.id ? undefined : 1}>
                        {d.conclusion}
                      </Body>
                    )}
                    <Caption>
                      {fmt.date(d.sheetDate ?? d.at)}
                      {d.title.startsWith(docKindLabel[d.kind]) ? '' : ` · ${docKindLabel[d.kind]}`}
                      {d.ai === 'approved' && d.reviewedBy ? ` · Duyệt bởi ${d.reviewedBy}` : ''}
                    </Caption>
                  </YStack>
                  <Pill tint={statusPill[d.ai].tint}>{statusPill[d.ai].label}</Pill>
                </XStack>
                {openId === d.id && (
                  <YStack paddingHorizontal={16} paddingBottom={16} gap={8}>
                    {d.extracted?.labs.length ? (
                      <YStack gap={2}>
                        {d.extracted.labs.map((l) => {
                          const k = l.key
                          const m = labMeta[k]
                          const flag = labStatus(k, { ...l, at: d.sheetDate ?? d.at }, adult)
                          const mark = flag ? flagMark[flag] : undefined
                          const unit = l.unit ?? m.unit
                          return (
                            <XStack key={k} gap={12} alignItems="baseline" paddingVertical={4}>
                              <Text
                                flex={1}
                                minWidth={140}
                                fontFamily="$body"
                                fontSize="$2"
                                color="$ink"
                                numberOfLines={1}
                              >
                                {m.label}
                                {unit && !m.qual ? <Text color="$inkSubtle"> {unit}</Text> : null}
                              </Text>
                              <XStack
                                width={150}
                                justifyContent="flex-end"
                                gap={4}
                                aria-label={mark ? `${labValueText(k, l)}, ${mark.word}` : undefined}
                              >
                                <Num scale="small" fontWeight={mark ? '600' : '500'} color={mark?.color ?? '$ink'}>
                                  {labValueText(k, l, false)}
                                </Num>
                                <Text
                                  width={12}
                                  fontFamily="$body"
                                  fontSize="$2"
                                  fontWeight="600"
                                  color={mark?.color ?? 'transparent'}
                                  aria-hidden
                                >
                                  {mark?.sign ?? ''}
                                </Text>
                              </XStack>
                            </XStack>
                          )
                        })}
                      </YStack>
                    ) : null}
                    {d.extracted?.findings && <Body small>{d.extracted.findings}</Body>}
                    {d.ai === 'rejected' && d.reviewedBy && <Caption>Yêu cầu bởi {d.reviewedBy}</Caption>}
                  </YStack>
                )}
              </YStack>
            ))
          )}
        </Surface>
      </YStack>
    </YStack>
  )
}
