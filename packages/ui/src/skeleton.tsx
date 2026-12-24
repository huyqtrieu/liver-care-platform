import { YStack, type YStackProps } from 'tamagui'
import { usePulse } from './hooks'

/** A grey block. Give it the size of the thing it stands in for. */
export function Skeleton(props: YStackProps) {
  const on = usePulse()
  return (
    <YStack
      backgroundColor="$skeleton"
      borderRadius={4}
      height={14}
      opacity={on ? 0.55 : 1}
      transition="slow"
      aria-hidden
      {...props}
    />
  )
}
