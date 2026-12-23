'use client'

import { api, fmt, hasPerm, type Patient, scoreKind, scoreSeries, severityRank } from '@liver-care/core'
import {
  Avatar,
  Body,
  Btn,
  Caption,
  Chip,
  EmptyState,
  Num,
  ScoreValue,
  SearchField,
  SeverityTag,
  SkeletonList,
  StoolStrip,
  Surface,
  useMe,
  useQuery,
} from '@liver-care/ui'
import { Plus } from 'lucide-react-native'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { PageHead, Shell } from '@/components/Shell'
import { REAL_AUTH } from '@/lib/mode'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
// Clinical order for the blood-group filter: O first (most common, universal donor), then A, B, AB; Rh+ before Rh−.
const BLOOD_ORDER = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']

export default function PatientsPage() {
  const q = useQuery(() => api.patients())
  const [query, setQuery] = useState('')
  const [bloodGroups, setBloodGroups] = useState<string[]>([])
  const router = useRouter()
  const me = useMe()

  // Distinct blood groups present, so the filter only offers groups that have patients.
  const groups = useMemo(() => {
    const rank = (g: string) => (BLOOD_ORDER.includes(g) ? BLOOD_ORDER.indexOf(g) : BLOOD_ORDER.length)
    return [...new Set((q.data ?? []).map((p) => p.bloodGroup).filter(Boolean))].sort((a, b) => rank(a) - rank(b))
  }, [q.data])

  const toggleBloodGroup = (g: string) =>
    setBloodGroups((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]))
  const filtering = query.trim() !== '' || bloodGroups.length > 0

  // Most urgent first: severity, then score. PELD and MELD are not directly comparable.
  const rows = useMemo(() => {
    const needle = fold(query.trim())
    return (q.data ?? [])
      .filter(
        (p) =>
          (!needle || fold(`${p.name} ${p.code} ${p.diagnosis}`).includes(needle)) &&
          (bloodGroups.length === 0 || bloodGroups.includes(p.bloodGroup)),
      )
      .sort(
        (a, b) =>
          severityRank[a.severity] - severityRank[b.severity] || (b.score?.value ?? -99) - (a.score?.value ?? -99),
      )
  }, [q.data, query, bloodGroups])

  return (
    <Shell>
      <PageHead
        title="Bệnh nhân"
        description="Sắp theo mức nguy hiểm, rồi theo điểm. PELD dưới 12 tuổi, MELD 3.0 từ 12 tuổi"
        action={
          REAL_AUTH && hasPerm(me, 'patient:create') ? (
            <Btn icon={Plus} onPress={() => router.push('/doctor/patients/new')}>
              Tạo hồ sơ
            </Btn>
          ) : undefined
        }
      />
      <YStack paddingHorizontal={{ default: 12, md: 24 }} paddingBottom={48} maxWidth={1680}>
        <Surface overflow="hidden">
          <XStack
            paddingHorizontal={16}
            paddingVertical={8}
            gap={12}
            alignItems="center"
            justifyContent="space-between"
            borderBottomWidth={1}
            borderColor="$line"
          >
            <Caption>
              {q.loading || q.error
                ? ''
                : filtering
                  ? `${rows.length} / ${q.data?.length ?? 0} bệnh nhân`
                  : `${rows.length} bệnh nhân`}
            </Caption>
            <YStack width={{ default: '100%', md: 280 }}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="Tên, mã hồ sơ, chẩn đoán"
                label="Lọc bệnh nhân"
                width="100%"
              />
            </YStack>
          </XStack>
          {groups.length > 0 && (
            <XStack
              paddingHorizontal={16}
              paddingVertical={10}
              gap={8}
              alignItems="center"
              flexWrap="wrap"
              borderBottomWidth={1}
              borderColor="$line"
            >
              <Caption fontWeight="600">Nhóm máu</Caption>
              {groups.map((g) => (
                <Chip key={g} selected={bloodGroups.includes(g)} onPress={() => toggleBloodGroup(g)}>
                  {g}
                </Chip>
              ))}
            </XStack>
          )}
          <XStack
            paddingHorizontal={16}
            paddingVertical={10}
            gap={16}
            borderBottomWidth={1}
            borderColor="$line"
            backgroundColor="$surfaceMuted"
            display={{ default: 'none', md: 'flex' }}
          >
            {/* Avatar indent lives inside the cell: padding on a flex-basis-0 cell would skew the column split. */}
            <XStack flex={1} flexBasis={0} minWidth={{ default: 140, xl: 260 }}>
              <Caption paddingLeft={46} fontWeight="600">
                Bệnh nhân
              </Caption>
            </XStack>
            <Caption width={80} textAlign="right">
              PELD/MELD
            </Caption>
            <Caption width={136}>Theo dõi tại nhà</Caption>
            <Caption width={{ default: 160, xl: 220 }}>Ghép gan</Caption>
            <Caption width={96} textAlign="right">
              Tái khám
            </Caption>
          </XStack>
          {q.loading ? (
            <SkeletonList rows={6} label="Đang tải danh sách bệnh nhân" />
          ) : q.error ? (
            <EmptyState
              title="Không tải được danh sách"
              body={q.error}
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              title={
                query
                  ? `Không có bệnh nhân khớp “${query}”`
                  : bloodGroups.length
                    ? `Không có bệnh nhân nhóm máu ${bloodGroups.join(', ')}`
                    : 'Chưa có bệnh nhân'
              }
              body={
                query
                  ? 'Thử tìm bằng mã hồ sơ, hoặc gõ tên không dấu.'
                  : bloodGroups.length
                    ? 'Thử bỏ bớt nhóm máu đã chọn.'
                    : 'Bệnh nhân sẽ xuất hiện khi được thêm vào khoa.'
              }
              action={
                filtering
                  ? {
                      label: 'Xóa bộ lọc',
                      onPress: () => {
                        setQuery('')
                        setBloodGroups([])
                      },
                    }
                  : undefined
              }
            />
          ) : (
            rows.map((p, i) => {
              const idx = p.transplant.findIndex((s) => s.status === 'active')
              const step = p.transplant[idx]
              const visitIn = p.nextVisit ? fmt.until(p.nextVisit) : undefined
              const missing = p.transplant.flatMap((s) => s.missing ?? []).length
              return (
                <XStack
                  key={p.id}
                  role="link"
                  tabIndex={0}
                  onPress={() => router.push(`/doctor/patients/${p.id}`)}
                  cursor="pointer"
                  backgroundColor={{ default: 'transparent', hover: '$paper' }}
                  outlineColor={{ 'focus-visible': '$brand' }}
                  outlineWidth={{ 'focus-visible': 2 }}
                  outlineStyle={{ 'focus-visible': 'solid' }}
                  outlineOffset={-2}
                  paddingHorizontal={16}
                  paddingVertical={9}
                  gap={16}
                  alignItems="center"
                  flexWrap={{ default: 'wrap', md: 'nowrap' }}
                  borderTopWidth={i === 0 ? 0 : 1}
                  borderColor="$line"
                >
                  <XStack flex={1} flexBasis={0} minWidth={{ default: 140, xl: 260 }} gap={12} alignItems="center">
                    <Avatar name={p.name} size={34} />
                    <YStack flex={1} gap={2}>
                      <XStack gap={8} alignItems="center" flexWrap="wrap">
                        <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$ink">
                          {p.name}
                        </Text>
                        <Caption fontVariant={['tabular-nums']}>
                          {fmt.age(p.dob)} · {p.code}
                        </Caption>
                        {p.severity !== 'stable' && <SeverityTag severity={p.severity} />}
                      </XStack>
                      {/* title gives the full diagnosis as a hover tooltip; Tamagui's Text types omit it but pass it to the DOM */}
                      <Caption numberOfLines={1} {...({ title: p.diagnosis } as object)}>
                        {p.diagnosis}
                      </Caption>
                    </YStack>
                  </XStack>
                  <YStack width={80}>
                    {p.transplantedAt ? (
                      <Caption textAlign="right">Sau ghép</Caption>
                    ) : (
                      <ScoreValue size="cell" kind={p.score?.kind} value={p.score?.value} delta={scoreDelta(p)} />
                    )}
                  </YStack>
                  <YStack width={136}>
                    <HomeTracking p={p} />
                  </YStack>
                  <YStack width={{ default: 160, xl: 220 }} gap={2}>
                    {p.transplantedAt ? (
                      <>
                        <Body small>Sau ghép</Body>
                        <Caption>
                          ngày thứ{' '}
                          <Num scale="small" tone="muted">
                            {Math.floor((Date.now() - new Date(p.transplantedAt).getTime()) / 864e5)}
                          </Num>
                        </Caption>
                      </>
                    ) : !p.transplant.length ? (
                      <Caption color="$inkSubtle">Chưa có chỉ định</Caption>
                    ) : step ? (
                      <>
                        <Body small>{step.title}</Body>
                        <XStack gap={8}>
                          <Caption>
                            <Num scale="small" tone="muted">
                              {idx + 1}/{p.transplant.length}
                            </Num>{' '}
                            bước
                          </Caption>
                          {missing > 0 && <Caption color="$caution">Thiếu {missing} hồ sơ</Caption>}
                        </XStack>
                      </>
                    ) : (
                      <>
                        <Body small>Hoàn tất</Body>
                        <Caption>
                          {p.transplant.length}/{p.transplant.length} bước
                        </Caption>
                      </>
                    )}
                  </YStack>
                  {p.nextVisit && visitIn ? (
                    <YStack width={96} alignItems="flex-end" gap={2}>
                      <Num scale="small">{fmt.date(p.nextVisit)}</Num>
                      <Caption color={visitIn.startsWith('Quá') ? '$caution' : undefined}>{visitIn}</Caption>
                    </YStack>
                  ) : (
                    <Num width={96} textAlign="right" scale="small" tone="muted">
                      –
                    </Num>
                  )}
                </XStack>
              )
            })
          )}
        </Surface>
      </YStack>
    </Shell>
  )
}

// Stool colour screens infants (PELD band); adults get weight change, an early sign of fluid build-up.
function HomeTracking({ p }: { p: Pick<Patient, 'dob' | 'stoolHistory' | 'growth'> }) {
  if (scoreKind(p) === 'PELD')
    return p.stoolHistory.length ? (
      <StoolStrip history={p.stoolHistory.slice(-7)} />
    ) : (
      <Caption color="$inkSubtle">Chưa ghi màu phân</Caption>
    )
  const [prev, last] = p.growth.slice(-2)
  if (!prev || !last) return <Caption color="$inkSubtle">–</Caption>
  const d = last.weightKg - prev.weightKg
  // shortcut: 2 kg threshold unsigned by the department
  return (
    <Caption
      color={d >= 2 ? '$caution' : undefined}
    >{`Cân nặng ${d < 0 ? '−' : '+'}${fmt.num(Math.abs(d), 1)} kg`}</Caption>
  )
}

function scoreDelta(p: Parameters<typeof scoreSeries>[0]) {
  const s = scoreSeries(p)
  return s.length >= 2 ? s[s.length - 1].value - s[s.length - 2].value : undefined
}
