import { Icon } from '@liver-care/ui'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { Text, XStack } from 'tamagui'

/** Back control after the reference: round white chip with an arrow, the parent's name beside it. */
export function BackLink({ label }: { label: string }) {
  return (
    <XStack
      role="button"
      aria-label={`Quay lại ${label}`}
      onPress={() => router.back()}
      alignSelf="flex-start"
      alignItems="center"
      gap={10}
      cursor="pointer"
      opacity={{ press: 0.7 }}
      marginBottom={-6}
    >
      <XStack
        width={{ default: 36, touchable: 44 }}
        height={{ default: 36, touchable: 44 }}
        borderRadius={9999}
        backgroundColor="$surface"
        alignItems="center"
        justifyContent="center"
        boxShadow="0 4px 12px rgba(40, 62, 110, 0.08)"
      >
        <Icon as={ArrowLeft} size={18} color="$brand" />
      </XStack>
      <Text fontFamily="$body" fontSize="$2" fontWeight="600" color="$inkMuted">
        {label}
      </Text>
    </XStack>
  )
}
