import { contacts } from '@liver-care/core'
import { palette } from '@liver-care/ui'
import type { ErrorBoundaryProps } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'

const action = (label: string, onPress: () => void, color: string = palette.brand) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    style={({ pressed }) => ({
      backgroundColor: color,
      borderRadius: 12,
      padding: 14,
      alignItems: 'center',
      opacity: pressed ? 0.7 : 1,
    })}
  >
    <Text style={{ color: palette.surface, fontSize: 17, fontWeight: '600' }}>{label}</Text>
  </Pressable>
)

/**
 * Shown when a screen throws. Plain React Native: the failure may be in the theme provider itself. The error text is
 * never shown, it may hold patient data.
 */
export function CrashScreen({ retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync()
  }, [])
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: palette.paper }}>
      <Text accessibilityRole="header" style={{ color: palette.ink, fontSize: 22, fontWeight: '700' }}>
        Ứng dụng gặp lỗi
      </Text>
      <Text style={{ color: palette.ink, fontSize: 17, lineHeight: 24 }}>
        Bấm thử lại. Nếu vẫn lỗi, đóng hẳn ứng dụng rồi mở lại. Việc gấp thì gọi ngay các số bên dưới.
      </Text>
      {action('Thử lại', () => void retry())}
      {action(
        `Gọi cấp cứu ${contacts.emergency}`,
        () => void Linking.openURL(`tel:${contacts.emergency}`).catch(() => undefined),
        palette.danger,
      )}
      {action(
        `Gọi khoa ${contacts.department}`,
        () => void Linking.openURL(`tel:${contacts.department.replace(/\s/g, '')}`).catch(() => undefined),
      )}
    </View>
  )
}
