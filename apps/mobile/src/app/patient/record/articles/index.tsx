import { type ArticleTopic, api, topicLabel } from '@liver-care/core'
import { Caption, Chip, EmptyState, SkeletonList, Surface, useQuery } from '@liver-care/ui'
import { router } from 'expo-router'
import { useState } from 'react'
import { XStack } from 'tamagui'
import { ListRow } from '@/lib/ListRow'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'
import { usePid } from '@/lib/session'
import { isChild } from '@/lib/who'

const topics = (Object.keys(topicLabel) as ArticleTopic[]).map((value) => ({ value, label: topicLabel[value] }))

export default function Library() {
  const pid = usePid()
  const q = useQuery(async () => {
    const [articles, p] = await Promise.all([api.articles(), api.patient(pid)])
    return { articles, p }
  }, [pid])
  // Everyday care is the useful default; danger signs stay one tap away.
  const [topic, setTopic] = useState<ArticleTopic>('chamSoc')
  // Only articles written for this patient's age group.
  const audience = q.data?.p && isChild(q.data.p) ? 'tre' : 'nguoiLon'
  const list = q.data?.articles.filter((a) => a.topic === topic && (a.audience === 'tatCa' || a.audience === audience))

  return (
    <Page>
      <ScreenHeader back="Hồ sơ" title="Tài liệu hướng dẫn" />
      {/* Wrapping chips keep all topics visible; a topic is required, so no deselect. */}
      <XStack role="radiogroup" aria-label="Chủ đề" flexWrap="wrap" gap={8}>
        {topics.map((o) => (
          <Chip key={o.value} role="radio" selected={topic === o.value} onPress={() => setTopic(o.value)}>
            {o.label}
          </Chip>
        ))}
      </XStack>
      <Surface overflow="hidden">
        {!list ? (
          <SkeletonList rows={3} label="Đang tải tài liệu" />
        ) : !list.length ? (
          <EmptyState
            title="Chưa có bài cho chủ đề này"
            body="Khoa đang soạn thêm. Trong lúc chờ, hỏi điều dưỡng qua mục Tin nhắn."
            action={{ label: 'Nhắn cho khoa', onPress: () => router.push('/patient/messages') }}
          />
        ) : (
          list.map((a, i) => (
            <ListRow
              key={a.id}
              first={i === 0}
              label={a.title}
              title={a.title}
              sub={a.summary}
              chevron
              onPress={() => router.push(`/patient/record/articles/${a.id}`)}
            />
          ))
        )}
      </Surface>
      <Caption>Nội dung do khoa biên soạn. Không thay thế chỉ định của bác sĩ điều trị.</Caption>
    </Page>
  )
}
