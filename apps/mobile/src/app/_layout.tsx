import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans'
import { api, auth } from '@liver-care/core'
import { config, palette } from '@liver-care/ui'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { TamaguiProvider } from 'tamagui'
import { REAL_API } from '@/lib/api/mode'
import { restoreReal } from '@/lib/realSession'

SplashScreen.preventAutoHideAsync()

// [mock] Expo web keeps the signed-in user id in localStorage; native keeps the session in memory only.
// shortcut: no secure storage, add expo-secure-store with real tokens.
const store = typeof localStorage !== 'undefined' ? localStorage : undefined
const KEY = 'gan_uid'
const PID_KEY = 'gan_pid'

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  })

  // Restore before the first route renders, so a reload does not bounce through the login screen.
  const [restored, setRestored] = useState(!REAL_API && !store?.getItem(KEY))

  useEffect(() => {
    // Real API (M2-L5): the session lives in the device's secure store; the mock user id is not kept.
    if (REAL_API) {
      restoreReal().finally(() => setRestored(true))
      return
    }
    const uid = store?.getItem(KEY)
    if (uid)
      api
        .restoreSession(uid)
        .then((me) => {
          if (!me) return store?.removeItem(KEY) // locked or gone meanwhile
          // Keep the chosen record across reloads for phones linked to several records.
          const pid = store?.getItem(PID_KEY)
          // Only an active link: a revoked one would make selectPatient throw inside this promise.
          if (pid && !me.patientId && me.links.some((l) => l.patientId === pid && l.status === 'active'))
            api.selectPatient(pid)
        })
        .finally(() => setRestored(true))
    return auth.subscribe(() => {
      const me = auth.get()
      if (me) store?.setItem(KEY, me.id)
      else store?.removeItem(KEY)
      if (me?.patientId) store?.setItem(PID_KEY, me.patientId)
      else store?.removeItem(PID_KEY)
    })
  }, [])

  const ready = (loaded || !!error) && restored
  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <TamaguiProvider config={config} defaultTheme="light">
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }} />
    </TamaguiProvider>
  )
}
