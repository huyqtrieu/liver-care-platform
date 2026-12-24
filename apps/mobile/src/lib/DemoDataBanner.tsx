import { Caption } from '@liver-care/ui'
import type { ReactNode } from 'react'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { YStack } from 'tamagui'
import { REAL_API } from './api/mode'

/**
 * GAP-28 bridge: signed in for real, the screens still show the mock data — say so on every screen.
 * The banner takes the top inset, so the screens under it get 0 and do not leave a second gap.
 */
export function DemoDataBanner({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  if (!REAL_API) return children
  return (
    <>
      <YStack
        backgroundColor="$cautionSoft"
        paddingTop={insets.top + 4}
        paddingBottom={4}
        paddingHorizontal={12}
        alignItems="center"
      >
        <Caption color="$caution">Dữ liệu mẫu, chưa nối API</Caption>
      </YStack>
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>{children}</SafeAreaInsetsContext.Provider>
    </>
  )
}
