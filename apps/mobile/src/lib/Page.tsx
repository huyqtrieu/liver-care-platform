import { tokenColor } from '@liver-care/ui'
import { type ReactNode, useState } from 'react'
import { Platform, RefreshControl } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, YStack } from 'tamagui'
import { TAB_BAR_SPACE } from './FloatingTabBar'

/** Scrollable screen body with safe-area top and the app's 16px side margin; clears the floating tab bar. */
export function Page({
  children,
  footer,
  bottomSpace = TAB_BAR_SPACE,
  keyboardInsets = true,
  onRefresh,
}: {
  children: ReactNode
  footer?: ReactNode
  bottomSpace?: number
  /** iOS scrolls the focused field above the keyboard; off where the screen already moves with it (Thread). */
  keyboardInsets?: boolean
  /** Pull to refresh: pass `useQuery().refresh`, which keeps the content up; the screen must show its `error`. */
  onRefresh?: () => Promise<unknown>
}) {
  const { top } = useSafeAreaInsets()
  const [refreshing, setRefreshing] = useState(false)
  const brand = tokenColor('$brand')
  const pull = () => {
    setRefreshing(true)
    onRefresh?.().finally(() => setRefreshing(false))
  }
  return (
    <YStack flex={1} backgroundColor="$paper">
      <ScrollView
        flex={1}
        contentContainerStyle={{
          paddingTop: top + 12,
          paddingHorizontal: 16,
          paddingBottom: footer ? 16 : bottomSpace,
          gap: 20,
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={keyboardInsets}
        refreshControl={
          onRefresh && Platform.OS !== 'web' ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={pull}
              progressViewOffset={top}
              tintColor={brand}
              colors={[brand]}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
      {/* Footer (e.g. a composer) sits above the floating tab bar, not under it. */}
      {footer ? <YStack marginBottom={bottomSpace ? bottomSpace - 12 : 0}>{footer}</YStack> : null}
    </YStack>
  )
}
