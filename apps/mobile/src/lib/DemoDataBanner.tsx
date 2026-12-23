import { Caption } from '@liver-care/ui'
import { YStack } from 'tamagui'
import { REAL_API } from './api/mode'

/** GAP-28 bridge: signed in for real, the screens still show the mock data — say so on every screen. */
export function DemoDataBanner() {
  if (!REAL_API) return null
  return (
    <YStack backgroundColor="$cautionSoft" paddingVertical={4} paddingHorizontal={12} alignItems="center">
      <Caption color="$caution">Dữ liệu mẫu, chưa nối API</Caption>
    </YStack>
  )
}
