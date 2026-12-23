'use client'

import { api, fmt } from '@liver-care/core'
import { Avatar, Body, Caption, EmptyState, pressKeys, SkeletonList, Surface, useQuery } from '@liver-care/ui'
import { useState } from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { Thread } from '@/components/record/Thread'
import { PageHead, Shell } from '@/components/Shell'

export default function InboxPage() {
  const q = useQuery(() => api.inbox())
  const [selected, setSelected] = useState<string>()
  const current = q.data?.find((t) => t.patient.id === (selected ?? q.data?.[0]?.patient.id))
  const waiting = q.data?.filter((t) => t.unanswered).length ?? 0

  return (
    <Shell>
      <PageHead
        title="Tin nhắn"
        description={
          q.loading && !q.data
            ? 'Đang tải tin nhắn'
            : q.error
              ? undefined
              : waiting
                ? `${waiting} cuộc trao đổi đang chờ khoa trả lời`
                : 'Đã trả lời hết tin nhắn'
        }
      />
      <XStack
        paddingHorizontal={{ default: 12, md: 24 }}
        paddingBottom={32}
        gap={16}
        flexDirection={{ default: 'column', lg: 'row' }}
        alignItems="flex-start"
        maxWidth={1680}
      >
        <Surface overflow="hidden" width={{ default: '100%', lg: 340 }}>
          {q.loading && !q.data ? (
            <SkeletonList rows={4} label="Đang tải tin nhắn" />
          ) : q.error ? (
            <EmptyState
              title="Không tải được tin nhắn"
              body={q.error}
              action={{ label: 'Tải lại', onPress: q.reload }}
            />
          ) : !q.data?.length ? (
            <EmptyState
              title="Chưa có tin nhắn"
              body="Câu hỏi, ảnh triệu chứng mà người bệnh hoặc gia đình gửi qua app sẽ hiện ở đây."
            />
          ) : (
            q.data.map((t, i) => {
              const on = t.patient.id === current?.patient.id
              return (
                <YStack
                  key={t.patient.id}
                  role="button"
                  aria-current={on}
                  tabIndex={0}
                  onPress={() => setSelected(t.patient.id)}
                  {...pressKeys(() => setSelected(t.patient.id))}
                  cursor="pointer"
                  padding={14}
                  gap={2}
                  borderTopWidth={i ? 1 : 0}
                  borderColor="$line"
                  backgroundColor={on ? '$brandSoft' : { default: 'transparent', hover: '$surfaceMuted' }}
                >
                  <XStack gap={12} alignItems="center">
                    <Avatar name={t.patient.name} size={44} />
                    <YStack flex={1} gap={2}>
                      <XStack justifyContent="space-between" gap={8}>
                        <Text
                          fontFamily="$body"
                          fontSize="$3"
                          fontWeight={t.unanswered ? '600' : '400'}
                          color="$ink"
                          numberOfLines={1}
                        >
                          {t.patient.name}
                        </Text>
                        <Caption
                          color={t.unanswered ? '$caution' : '$inkMuted'}
                          fontWeight={t.unanswered ? '600' : '400'}
                        >
                          {t.unanswered ? `Chờ · ${fmt.ago(t.last.at)}` : fmt.ago(t.last.at)}
                        </Caption>
                      </XStack>
                      <Body small muted numberOfLines={1}>
                        {t.last.from === 'staff'
                          ? 'Khoa: '
                          : t.last.author === t.patient.name
                            ? ''
                            : `${t.last.author}: `}
                        {t.last.text}
                      </Body>
                    </YStack>
                  </XStack>
                </YStack>
              )
            })
          )}
        </Surface>
        <YStack flex={1} width="100%">
          {current && <Thread key={current.patient.id} patient={current.patient} onSent={q.reload} withContext />}
        </YStack>
      </XStack>
    </Shell>
  )
}
