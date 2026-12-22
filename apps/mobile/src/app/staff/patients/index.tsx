import { api, fmt, severityRank } from '@liver-care/core'
import {
  Avatar,
  EmptyState,
  Notice,
  Num,
  ScoreValue,
  SearchField,
  SectionHead,
  SeverityTag,
  SkeletonList,
  Surface,
  useQuery,
} from '@liver-care/ui'
import { router } from 'expo-router'
import { HeartPulse } from 'lucide-react-native'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { ListRow } from '@/lib/ListRow'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

export default function Patients() {
  const q = useQuery(() => api.patients(), [])
  const [query, setQuery] = useState('')
  const needle = fold(query.trim())
  // Sickest first: severity of latest report, then PELD/MELD.
  const list = q.data
    ?.filter((p) => !needle || fold(`${p.name} ${p.code} ${p.diagnosis}`).includes(needle))
    .sort(
      (a, b) => severityRank[a.severity] - severityRank[b.severity] || (b.score?.value ?? 0) - (a.score?.value ?? 0),
    )

  return (
    <Page>
      <ScreenHeader
        title="Bệnh nhân"
        description={
          q.data ? (
            <>
              <Num scale="small" color="$inkMuted">
                {q.data.length}
              </Num>{' '}
              người bệnh đang theo dõi, nặng nhất ở trên
            </>
          ) : (
            'Đang tải'
          )
        }
      />

      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Tìm theo tên, mã hồ sơ, chẩn đoán"
        label="Tìm bệnh nhân"
      />

      {q.error && <Notice text={q.error} onRetry={q.reload} />}

      {needle ? <SectionHead title="Kết quả tìm kiếm" icon={HeartPulse} tint="pink" count={list?.length} /> : null}
      <Surface overflow="hidden" marginTop={needle ? -8 : 0}>
        {q.loading && !list ? (
          <SkeletonList rows={6} label="Đang tải bệnh nhân" />
        ) : !list?.length ? (
          <EmptyState
            title={needle ? `Không có ai khớp “${query}”` : 'Chưa có bệnh nhân'}
            body={
              needle
                ? 'Thử tìm bằng mã hồ sơ, hoặc gõ tên không dấu.'
                : 'Người bệnh được khoa tiếp nhận sẽ hiện ở đây cùng điểm PELD hoặc MELD mới nhất.'
            }
            action={needle ? { label: 'Xóa tìm kiếm', onPress: () => setQuery('') } : undefined}
          />
        ) : (
          list.map((p, i) => (
            <ListRow
              key={p.id}
              first={i === 0}
              label={`Mở hồ sơ ${p.name}`}
              onPress={() => router.push(`/staff/patients/${p.id}`)}
              leading={<Avatar name={p.name} size={48} />}
              title={
                <XStack gap={6} alignItems="center" flexWrap="wrap">
                  <Text
                    fontFamily="$body"
                    fontSize="$3"
                    lineHeight="$3"
                    fontWeight="600"
                    color="$ink"
                    flexShrink={1}
                    numberOfLines={1}
                  >
                    {p.name}
                  </Text>
                  {p.severity !== 'stable' && <SeverityTag severity={p.severity} />}
                </XStack>
              }
              sub={`${fmt.age(p.dob)}, ${p.diagnosis}`}
              trailing={
                // Right-aligned so scores line up down the column; the label says which score.
                <YStack
                  alignItems="center"
                  justifyContent="center"
                  width={58}
                  height={54}
                  borderRadius={16}
                  backgroundColor="$surfaceMuted"
                >
                  <ScoreValue size="cell" kind={p.score?.kind} value={p.score?.value} />
                </YStack>
              }
            />
          ))
        )}
      </Surface>
    </Page>
  )
}
