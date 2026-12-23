import type { AuthTokens } from '@liver-care/contracts'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const KEY = 'lc.session'
// Expo web has no secure store (SecureStore is Android/iOS only): the web build keeps the pair in memory only.
let memory: AuthTokens | undefined

/** The token pair (M2-L5): the device's secure store (Keychain / Keystore) on a phone, never AsyncStorage. */
export const tokenStore = {
  async get(): Promise<AuthTokens | undefined> {
    if (Platform.OS === 'web') return memory
    const raw = await SecureStore.getItemAsync(KEY).catch(() => null)
    return raw ? (JSON.parse(raw) as AuthTokens) : undefined
  },
  async set(tokens: AuthTokens) {
    if (Platform.OS === 'web') memory = tokens
    else await SecureStore.setItemAsync(KEY, JSON.stringify(tokens))
  },
  async clear() {
    memory = undefined
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(KEY).catch(() => undefined)
  },
}

const DEVICE_KEY = 'lc.videoDevice'

/**
 * One id per app install for the video token (D-04), kept in the secure store so this phone and another device of the
 * same account do not kick each other. Native only: `crypto.randomUUID` is shimmed by LiveKit's `registerGlobals`.
 */
export async function videoDeviceId(): Promise<string> {
  const known = await SecureStore.getItemAsync(DEVICE_KEY).catch(() => null)
  if (known) return known
  const id = crypto.randomUUID()
  await SecureStore.setItemAsync(DEVICE_KEY, id)
  return id
}
