import type { AuthTokens } from '@liver-care/contracts'
import { File, Paths } from 'expo-file-system'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const KEY = 'lc.session'
// Expo web has no secure store (SecureStore is Android/iOS only): the web build keeps the pair in memory only.
let memory: AuthTokens | undefined
// Never in a backup, never moved to another phone.
const HERE_ONLY = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

/** The token pair (M2-L5): the device's secure store (Keychain / Keystore) on a phone, never AsyncStorage. */
export const tokenStore = {
  /** Rejects when the store cannot be read: that is not the same as nobody signed in. */
  async get(): Promise<AuthTokens | undefined> {
    if (Platform.OS === 'web') return memory
    const raw = await SecureStore.getItemAsync(KEY)
    try {
      return raw ? (JSON.parse(raw) as AuthTokens) : undefined
    } catch {
      return undefined
    }
  },
  async set(tokens: AuthTokens) {
    if (Platform.OS === 'web') memory = tokens
    else await SecureStore.setItemAsync(KEY, JSON.stringify(tokens), HERE_ONLY)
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
  await SecureStore.setItemAsync(DEVICE_KEY, id, HERE_ONLY)
  return id
}

/**
 * iOS keeps Keychain items after the app is deleted: on the first start of an install, drop what an earlier one left,
 * so a reinstalled app is never already signed in.
 */
export async function forgetOldInstall(): Promise<void> {
  if (Platform.OS !== 'ios') return
  try {
    const mark = new File(Paths.document, 'installed')
    if (mark.exists) return
    await tokenStore.clear()
    await SecureStore.deleteItemAsync(DEVICE_KEY)
    mark.create()
  } catch {
    // No mark written: the next start tries again.
  }
}
