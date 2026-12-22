import { api, topicLabel } from '@liver-care/core'
import { Body, Caption, EmptyState, Skeleton, Title, useQuery } from '@liver-care/ui'
import { router, useLocalSearchParams } from 'expo-router'
import { YStack } from 'tamagui'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'

export default function ArticleView() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery(() => api.articles(), [])
  const a = q.data?.find((x) => x.id === id)

  return (
    <Page>
      <ScreenHeader
        back="Tài liệu"
        title={a?.title ?? 'Tài liệu hướng dẫn'}
        description={a ? topicLabel[a.topic] : undefined}
      />
      {!q.data ? (
        <YStack gap={12}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={60} />
          ))}
        </YStack>
      ) : !a ? (
        <EmptyState
          title="Không tìm thấy bài"
          body="Bài này có thể đã được khoa gỡ hoặc thay bản mới."
          action={{ label: 'Về danh sách', onPress: () => router.back() }}
        />
      ) : (
        <YStack gap={16} maxWidth={560}>
          {/* Reading text: slightly larger leading for long paragraphs. */}
          {a.body.map((t) => (
            <Body key={t} lineHeight="26px">
              {t}
            </Body>
          ))}
        </YStack>
      )}
    </Page>
  )
}
