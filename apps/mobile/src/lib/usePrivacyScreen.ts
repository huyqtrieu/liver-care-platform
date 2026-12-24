import {
  allowScreenCaptureAsync,
  enableAppSwitcherProtectionAsync,
  preventScreenCaptureAsync,
} from 'expo-screen-capture'
import { useEffect } from 'react'
import { Platform } from 'react-native'

const KEY = 'staff'
const ignore = () => undefined

/**
 * NFR-019 (proposal, OQ-011): no screenshots in the staff app. Families may take them, to show a result to a relative
 * (owner, 2026-12-24). iOS also blurs the app for everyone in the app switcher; Android ties that to the screenshot
 * block (FLAG_SECURE), so there only staff screens are hidden.
 */
export function usePrivacyScreen(staff: boolean) {
  useEffect(() => {
    if (Platform.OS === 'ios') enableAppSwitcherProtectionAsync(1).catch(ignore)
  }, [])
  useEffect(() => {
    if (!staff || Platform.OS === 'web') return
    preventScreenCaptureAsync(KEY).catch(ignore)
    return () => {
      allowScreenCaptureAsync(KEY).catch(ignore)
    }
  }, [staff])
}
