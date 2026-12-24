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
 * `bar`: a real alert, so it stands above that line and shows on every screen (M5-R1b).
 */
export function DemoDataBanner({ children, hidden, bar }: { children: ReactNode; hidden?: boolean; bar?: ReactNode }) {
  const insets = useSafeAreaInsets()
  const [height, setHeight] = useState(0)
  if (!REAL_API) return children
  const shown = !!bar || !hidden
  // Same tree with or without the line: swapping it would remount the tabs and lose what is being typed.
  return (
    <>
      <YStack
        display={shown ? 'flex' : 'none'}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        backgroundColor="$cautionSoft"
        paddingTop={insets.top}
      >
        {bar}
        <YStack display={hidden ? 'none' : 'flex'} paddingVertical={4} paddingHorizontal={12} alignItems="center">
          <Caption color="$caution">Dữ liệu mẫu, chưa nối API</Caption>
        </YStack>
      </YStack>
      <SafeAreaInsetsContext.Provider value={shown ? { ...insets, top: 0 } : insets}>
        <AbovePage.Provider value={shown ? height : 0}>{children}</AbovePage.Provider>
      </SafeAreaInsetsContext.Provider>
    </>
  )
}
