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
      width={92}
      gap={2}
      paddingVertical={10}
      paddingHorizontal={8}
      borderRadius={16}
      backgroundColor={video ? '$skySoft' : '$surfaceMuted'}
      alignItems="center"
      flexShrink={0}
    >
      {withDate && <Caption fontVariant={['tabular-nums']}>{fmt.day(a.at)}</Caption>}
      <Text fontFamily="$body" fontVariant={['tabular-nums']} fontSize="$5" fontWeight="600" color="$ink">
        {fmt.time(a.at)}
      </Text>
      <XStack gap={4} alignItems="center">
        <Icon as={video ? Video : Building2} size={13} color={video ? '$sky' : '$inkMuted'} />
        <Caption>{video ? 'Gọi video' : 'Tại khoa'}</Caption>
      </XStack>
    </YStack>
  )
}
