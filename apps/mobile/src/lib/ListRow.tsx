import { Body, Icon } from '@liver-care/ui'
import { ChevronRight } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { XStack, YStack } from 'tamagui'
import { tap } from './tap'

/**
 * List row after the reference's doctor list: leading avatar or icon chip, name bold,
 * one muted line under it, time or score right-aligned. Rows sit inside one Surface.
 * A pressable row reads as one button from its own text; a second button goes in `action`, beside it, never inside.
 */
export function ListRow({
  leading,
  title,
  sub,
  trailing,
  children,
  onPress,
  first,
  chevron,
  action,
}: {
  leading?: ReactNode
  title: ReactNode
  sub?: ReactNode
  trailing?: ReactNode
  children?: ReactNode
  onPress?: () => void
  first?: boolean
  chevron?: boolean
  action?: ReactNode
}) {
  const row = (
    <XStack
      {...(onPress && tap(onPress))}
      flex={action ? 1 : undefined}
      paddingLeft={16}
      paddingRight={action ? 12 : 16}
      paddingVertical={12}
      gap={12}
      // Tall rows (with a note or tag) keep the avatar level with the name, as in the reference.
      alignItems={children ? 'flex-start' : 'center'}
      borderTopWidth={first || action ? 0 : 1}
      borderTopColor="$line"
      backgroundColor={onPress ? { default: 'transparent', press: '$surfaceMuted' } : 'transparent'}
    >
      {leading}
      <YStack flex={1} gap={4}>
        {typeof title === 'string' ? (
          <Body strong numberOfLines={1}>
            {title}
          </Body>
        ) : (
          title
        )}
        {typeof sub === 'string' ? (
          <Body small muted numberOfLines={2}>
            {sub}
          </Body>
        ) : (
          sub
        )}
        {children}
      </YStack>
      {trailing}
      {chevron && <Icon as={ChevronRight} size={18} color="$inkSubtle" />}
    </XStack>
  )
  if (!action) return row
  return (
    <XStack borderTopWidth={first ? 0 : 1} borderTopColor="$line">
      {row}
      {/* Touch on the rest of this column still opens the row. */}
      <YStack onPress={onPress} paddingRight={16} paddingVertical={12}>
        {action}
      </YStack>
    </XStack>
  )
}
