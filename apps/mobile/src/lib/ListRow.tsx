import { Caption, Icon } from '@liver-care/ui'
import { ChevronRight } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Text, XStack, YStack } from 'tamagui'

/**
 * List row after the reference's doctor list: leading avatar or icon chip, name bold,
 * one muted line under it, time or score right-aligned. Rows sit inside one Surface.
 */
export function ListRow({
  leading,
  title,
  sub,
  trailing,
  children,
  onPress,
  first,
  label,
  chevron,
}: {
  leading?: ReactNode
  title: ReactNode
  sub?: ReactNode
  trailing?: ReactNode
  children?: ReactNode
  onPress?: () => void
  first?: boolean
  label?: string
  chevron?: boolean
}) {
  return (
    <XStack
      role={onPress ? 'button' : undefined}
      aria-label={label}
      onPress={onPress}
      cursor={onPress ? 'pointer' : undefined}
      paddingHorizontal={16}
      paddingVertical={14}
      gap={14}
      // Tall rows (with a note or tag) keep the avatar level with the name, as in the reference.
      alignItems={children ? 'flex-start' : 'center'}
      borderTopWidth={first ? 0 : 1}
      borderTopColor="$line"
      backgroundColor={onPress ? { default: 'transparent', press: '$surfaceMuted' } : 'transparent'}
    >
      {leading}
      <YStack flex={1} gap={3}>
        {typeof title === 'string' ? (
          <Text fontFamily="$body" fontSize="$3" lineHeight="$3" fontWeight="600" color="$ink" numberOfLines={1}>
            {title}
          </Text>
        ) : (
          title
        )}
        {typeof sub === 'string' ? (
          <Caption fontSize="$2" lineHeight="$2" numberOfLines={2}>
            {sub}
          </Caption>
        ) : (
          sub
        )}
        {children}
      </YStack>
      {trailing}
      {chevron && <Icon as={ChevronRight} size={18} color="$inkSubtle" />}
    </XStack>
  )
}
