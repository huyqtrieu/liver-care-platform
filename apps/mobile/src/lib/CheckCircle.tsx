import { Icon } from '@liver-care/ui'
import { Check } from 'lucide-react-native'
import { YStack } from 'tamagui'

/** Round tick of a tappable row. Decorative: the row itself carries the role and the checked state. */
export function CheckCircle({ checked }: { checked: boolean }) {
  return (
    <YStack
      width={24}
      height={24}
      borderRadius={9999}
      borderWidth={2}
      borderColor={checked ? '$brand' : '$control'}
      backgroundColor={checked ? '$brand' : '$surface'}
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
    >
      {checked && <Icon as={Check} size={14} color="$surface" strokeWidth={2.6} />}
    </YStack>
  )
}
