'use client'

import { type Appointment, fmt } from '@liver-care/core'
import { Caption, Icon } from '@liver-care/ui'
import { Building2, Video } from 'lucide-react-native'
import { Text, XStack, YStack } from 'tamagui'

/** Time chip for an appointment. Same encoding as the mobile app: sky for video, neutral for in-clinic. */
export function ApptWhen({ a, withDate }: { a: Appointment; withDate?: boolean }) {
  const video = a.mode === 'video'
  return (
    <YStack
      width={96}
      paddingVertical={8}
      paddingHorizontal={4}
      borderRadius={12}
      backgroundColor={video ? '$skySoft' : '$surfaceMuted'}
      alignItems="center"
      flexShrink={0}
    >
      {withDate && <Caption fontVariant={['tabular-nums']}>{fmt.day(a.at)}</Caption>}
      <Text
        fontFamily="$body"
        fontVariant={['tabular-nums']}
        fontSize="$4"
        lineHeight="$4"
        fontWeight="600"
        color="$ink"
      >
        {fmt.time(a.at)}
      </Text>
      <XStack gap={4} alignItems="center">
        <Icon as={video ? Video : Building2} size={13} color={video ? '$sky' : '$inkMuted'} />
        <Caption numberOfLines={1}>{video ? 'Gọi video' : 'Tại khoa'}</Caption>
      </XStack>
    </YStack>
  )
}
