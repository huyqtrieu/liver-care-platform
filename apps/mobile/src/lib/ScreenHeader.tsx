import { IconButton } from '@liver-care/ui'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Text, XStack, YStack } from 'tamagui'

/**
 * The one screen header for the app: optional round back chip on the title's row,
 * the title, one muted description (max two lines) and an optional action on the right.
 * Screens pass content only, so size, colour and spacing never drift between screens.
 */
export function ScreenHeader({
  title,
  description,
  back,
  action,
}: {
  title: string
  description?: ReactNode
  back?: string
  action?: ReactNode
}) {
  return (
    <XStack gap={12} alignItems="center">
      {back ? (
        <XStack flexShrink={0}>
          <IconButton icon={ArrowLeft} label={`Quay lại ${back}`} onPress={() => router.back()} />
        </XStack>
      ) : null}
      <YStack flex={1} gap={2} minWidth={0}>
        <Text
          role="heading"
          aria-level={1}
          fontFamily="$body"
          fontSize="$5"
          lineHeight="$5"
          fontWeight="600"
          letterSpacing={-0.3}
          color="$ink"
          numberOfLines={2}
        >
          {title}
        </Text>
        {description !== undefined && description !== null && description !== false ? (
          <Text fontFamily="$body" fontSize="$2" lineHeight="$2" color="$inkMuted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </YStack>
      {action ? <XStack flexShrink={0}>{action}</XStack> : null}
    </XStack>
  )
}
