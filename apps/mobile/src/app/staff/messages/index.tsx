import { api, fmt } from '@liver-care/core'
import { Avatar, Caption, EmptyState, Num, SeverityTag, SkeletonList, Surface, useQuery } from '@liver-care/ui'
import { router, useFocusEffect } from 'expo-router'
import { useCallback } from 'react'
import { Text, XStack } from 'tamagui'
import { ListRow } from '@/lib/ListRow'
import { Page } from '@/lib/Page'
import { ScreenHeader } from '@/lib/ScreenHeader'

export default function Inbox() {
  const q = useQuery(() => api.inbox(), [])
  useFocusEffect(useCallback(() => q.reload(), [q.reload]))
  const waiting = q.data?.filter((t) => t.unanswered).length ?? 0

  return (
    <Page>
      <ScreenHeader
        title="Tin nhắn"
        description={
          q.data ? (
            <>
              <Num scale="small" color={waiting ? '$caution' : '$inkMuted'}>
                {waiting}
              </Num>{' '}
              cuộc trò chuyện chờ trả lời
            </>
          ) : (
            'Đang tải'
          )
        }
      />

      <Surface overflow="hidden">
        {!q.data ? (
          <SkeletonList rows={4} label="Đang tải tin nhắn" />
        ) : !q.data.length ? (
          <EmptyState title="Chưa có tin nhắn" body="Câu hỏi và ảnh người bệnh, gia đình gửi qua app sẽ hiện ở đây." />
        ) : (
          q.data.map(({ patient, last, unanswered, severity }, i) => (
            <ListRow
              key={patient.id}
              first={i === 0}
              label={`Mở tin nhắn với ${patient.name}${unanswered ? ', chờ trả lời' : ''}`}
              onPress={() => router.push(`/staff/messages/${patient.id}`)}
              leading={<Avatar name={patient.name} size={48} />}
              title={
                <XStack justifyContent="space-between" gap={8} alignItems="center">
                  <Text
                    flex={1}
                    fontFamily="$body"
                    fontSize="$3"
                    lineHeight="$3"
                    fontWeight="600"
                    color="$ink"
                    numberOfLines={1}
                  >
                    {patient.name}
                  </Text>
                  {/* Unanswered threads say so in words, in the time slot, without an extra row. */}
                  <Caption color={unanswered ? '$caution' : '$inkMuted'} fontWeight={unanswered ? '600' : '400'}>
                    {unanswered ? `Chờ · ${fmt.ago(last.at)}` : fmt.ago(last.at)}
                  </Caption>
                </XStack>
              }
              sub={
                <Caption
                  fontSize="$2"
                  lineHeight="$2"
                  numberOfLines={2}
                  color={unanswered ? '$ink' : '$inkMuted'}
                  fontWeight={unanswered ? '500' : '400'}
                >
                  {`${last.from === 'staff' ? 'Khoa: ' : ''}${last.text}${last.photos ? ` (${last.photos} ảnh)` : ''}`}
                </Caption>
              }
            >
              {severity !== 'stable' && (
                <XStack marginTop={4}>
                  <SeverityTag severity={severity} />
                </XStack>
              )}
            </ListRow>
          ))
        )}
      </Surface>
    </Page>
  )
}
