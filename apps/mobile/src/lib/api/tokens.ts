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
