import { palette, tokenColor } from '@liver-care/ui'
import { createContext, type ReactNode, useContext, useState } from 'react'
import { KeyboardAvoidingView, Platform, RefreshControl } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ScrollView, YStack } from 'tamagui'
import { tabBarTop } from './FloatingTabBar'

/** Height of what sits above the page (DemoDataBanner): the keyboard overlap is measured from the window's bottom. */
export const AbovePage = createContext(0)

/**
 * Scrollable screen body with safe-area top and the app's 16px side margin; clears the floating tab bar and the
 * keyboard. Android is edge-to-edge, so the window no longer shrinks for the keyboard: the page does it itself.
 */
export function Page({
  children,
  footer,
  bottomSpace,
  keyboardInsets = true,
  onRefresh,
}: {
  children: ReactNode
  footer?: ReactNode
  /** Screens without the tab bar: space under the content, on top of the system's own bottom inset. */
  bottomSpace?: number
  /** iOS scrolls the focused field above the keyboard; off where the footer must ride on it instead (Thread). */
  keyboardInsets?: boolean
  /** Pull to refresh: pass `useQuery().refresh`, which keeps the content up; the screen must show its `error`. */
  onRefresh?: () => Promise<unknown>
}) {
  const { top, bottom } = useSafeAreaInsets()
  const above = useContext(AbovePage)
  const clear = bottomSpace === undefined ? tabBarTop(bottom) : bottomSpace + bottom
  const footerLift = clear + 8
  const [refreshing, setRefreshing] = useState(false)
  const brand = tokenColor('$brand')
  const pull = () => {
    setRefreshing(true)
    onRefresh?.().finally(() => setRefreshing(false))
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.paper }}
      behavior="padding"
      enabled={Platform.OS === 'android' || !keyboardInsets}
      // The footer already stands `footerLift` above the bottom edge; the keyboard covers that part.
      keyboardVerticalOffset={above - (footer ? footerLift : 0)}
    >
      <ScrollView
        flex={1}
        contentContainerStyle={{
          paddingTop: top + 12,
          paddingHorizontal: 16,
          paddingBottom: footer ? 16 : bottomSpace === undefined ? clear + 20 : clear,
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
      {footer ? <YStack marginBottom={footerLift}>{footer}</YStack> : null}
    </KeyboardAvoidingView>
  )
}
