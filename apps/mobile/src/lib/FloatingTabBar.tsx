import { elevation, Icon } from '@liver-care/ui'
import type { BottomTabBarProps } from 'expo-router/tabs'
import { type LucideIcon, Plus } from 'lucide-react-native'
import { Text, XStack, YStack } from 'tamagui'
import { tap } from './tap'

const BAR_HEIGHT = 68
// Above the home indicator or the Android navigation buttons, 16px from the edge on phones without either.
const barBottom = (inset: number) => Math.max(inset, 12) + 4

/** Top edge of the bar, measured from the bottom of the screen; Page keeps its content above it. */
export const tabBarTop = (inset: number) => barBottom(inset) + BAR_HEIGHT

export type TabSpec = { name: string; label: string; icon: LucideIcon; badge?: number; badgeText?: string }

/**
 * Floating white tab bar after the client's reference, with a raised round "+" in the middle.
 * Every tab shows its label: caregivers should not have to guess what an icon means.
 */
export function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  tabs,
  fab,
}: BottomTabBarProps & { tabs: TabSpec[]; fab?: { label: string; onPress: () => void; icon?: LucideIcon } }) {
  const { bottom } = insets
  const visible = state.routes.filter((r) => tabs.some((t) => t.name === r.name))
  const mid = Math.ceil(visible.length / 2)

  const tab = (routeName: string, key: string) => {
    const spec = tabs.find((t) => t.name === routeName)!
    const focused = state.routes[state.index]?.name === routeName
    const press = () => {
      // As the stock bar: the stack inside the tab listens, so tapping the open tab goes back to its first screen.
      const e = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true })
      if (!focused && !e.defaultPrevented) navigateToTab(key)
    }
    return (
      <YStack
        key={key}
        {...tap(press, 'tab')}
        aria-selected={focused}
        aria-label={spec.badge ? `${spec.label}, ${spec.badge} ${spec.badgeText ?? 'chưa đọc'}` : spec.label}
        flex={1}
        height={56}
        alignItems="center"
        justifyContent="center"
        gap={4}
      >
        <YStack position="relative">
          <Icon as={spec.icon} size={22} color={focused ? '$brand' : '$inkSubtle'} strokeWidth={focused ? 2.3 : 2} />
          {spec.badge ? (
            <YStack
              position="absolute"
              top={-7}
              right={-10}
              minWidth={17}
              height={17}
              paddingHorizontal={4}
              borderRadius={9999}
              backgroundColor="$inkMuted"
              alignItems="center"
              justifyContent="center"
              borderWidth={2}
              borderColor="$surface"
            >
              <Text
                fontFamily="$body"
                fontSize={10}
                lineHeight="12px"
                fontWeight="600"
                color="$surface"
                maxFontSizeMultiplier={1.2}
              >
                {spec.badge}
              </Text>
            </YStack>
          ) : null}
        </YStack>
        <Text
          fontFamily="$body"
          fontSize={12}
          lineHeight="15px"
          fontWeight={focused ? '600' : '500'}
          color={focused ? '$brand' : '$inkMuted'}
          numberOfLines={1}
          // The bar is a fixed 68px, five tabs wide: past this size labels would be cut (iOS tab bars do not scale at all).
          maxFontSizeMultiplier={1.2}
          aria-hidden
        >
          {spec.label}
        </Text>
      </YStack>
    )
  }

  return (
    <XStack
      role="tablist"
      position="absolute"
      left={16}
      right={16}
      bottom={barBottom(bottom)}
      height={BAR_HEIGHT}
      paddingHorizontal={8}
      alignItems="center"
      backgroundColor="$surface"
      borderRadius={9999}
      boxShadow={elevation.raised}
    >
      {visible.slice(0, mid).map((r) => tab(r.name, r.key))}
      {/* No "+" for users without the action (e.g. view-only relatives): tabs share the width evenly instead. */}
      {fab && (
        <YStack flex={1} alignItems="center">
          <YStack
            {...tap(fab.onPress)}
            aria-label={fab.label}
            width={56}
            height={56}
            borderRadius={9999}
            backgroundColor={{ default: '$brand', press: '$brandPress' }}
            boxShadow={elevation.lift}
            alignItems="center"
            justifyContent="center"
            scale={{ press: 0.94 }}
          >
            <Icon as={fab.icon ?? Plus} size={26} color="$surface" strokeWidth={2.6} />
          </YStack>
        </YStack>
      )}
      {visible.slice(mid).map((r) => tab(r.name, r.key))}
    </XStack>
  )
}
