import { Caption } from '@liver-care/ui'
import { type ReactNode, useState } from 'react'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { YStack } from 'tamagui'
import { REAL_API } from './api/mode'
import { AbovePage } from './Page'

/**
 * GAP-28 bridge: signed in for real, the screens still show the mock data — say so on every screen.
 * `hidden`: screens on the API, where a real alert must not stand under "sample data" (M5-L9a).
 * The banner takes the top inset, so the screens under it get 0 and do not leave a second gap.
 */
export function DemoDataBanner({ children, hidden }: { children: ReactNode; hidden?: boolean }) {
  const insets = useSafeAreaInsets()
  const [height, setHeight] = useState(0)
  if (!REAL_API) return children
  // Same tree with or without the line: swapping it would remount the tabs and lose what is being typed.
  return (
    <>
      <YStack
        display={hidden ? 'none' : 'flex'}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        backgroundColor="$cautionSoft"
        paddingTop={insets.top + 4}
        paddingBottom={4}
        paddingHorizontal={12}
        alignItems="center"
      >
        <Caption color="$caution">Dữ liệu mẫu, chưa nối API</Caption>
      </YStack>
      <SafeAreaInsetsContext.Provider value={hidden ? insets : { ...insets, top: 0 }}>
        <AbovePage.Provider value={hidden ? 0 : height}>{children}</AbovePage.Provider>
      </SafeAreaInsetsContext.Provider>
    </>
  )
}
