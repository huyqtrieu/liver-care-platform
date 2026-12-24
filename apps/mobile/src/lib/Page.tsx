import type { ReactNode } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, YStack } from 'tamagui'
import { TAB_BAR_SPACE } from './FloatingTabBar'

/** Scrollable screen body with safe-area top and the app's 16px side margin; clears the floating tab bar. */
export function Page({
  children,
  footer,
  bottomSpace = TAB_BAR_SPACE,
}: {
  children: ReactNode
  footer?: ReactNode
  bottomSpace?: number
}) {
  const { top } = useSafeAreaInsets()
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
      >
        {children}
      </ScrollView>
      {/* Footer (e.g. a composer) sits above the floating tab bar, not under it. */}
      {footer ? <YStack marginBottom={bottomSpace ? bottomSpace - 12 : 0}>{footer}</YStack> : null}
    </YStack>
  )
}
