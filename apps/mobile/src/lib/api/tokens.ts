import type { AuthTokens } from '@liver-care/contracts'
import { File, Paths } from 'expo-file-system'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { REAL_API } from './mode'

const KEY = 'lc.session'
const BACKGROUND_KEY = 'lc.staffBackgroundAt'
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
    if (Platform.OS === 'web') return
    await SecureStore.deleteItemAsync(KEY).catch(() => undefined)
    await SecureStore.deleteItemAsync(BACKGROUND_KEY).catch(() => undefined)
  },
}

/**
 * When the unlocked staff app left the foreground (AF-08). Only stored while it is away: nothing stored means it was
 * locked, crashed or storage failed, and `lockOnStart` locks. Not kept on Expo web, where no session outlives the page.
 */
export const backgroundStore = {
  async get(): Promise<number | undefined> {
    if (Platform.OS === 'web') return undefined
    const raw = await SecureStore.getItemAsync(BACKGROUND_KEY).catch(() => null)
    return raw ? Number(raw) : undefined
  },
  // Synchronous: the system may kill the app right after it leaves the foreground.
  set(at?: number) {
    if (!REAL_API || Platform.OS === 'web') return
    try {
      SecureStore.setItem(BACKGROUND_KEY, at === undefined ? '' : String(at))
    } catch {
      // Storage error means locked: no older time may stay behind.
      void SecureStore.deleteItemAsync(BACKGROUND_KEY).catch(() => undefined)
    }
  },
}

const DEVICE_KEY = 'lc.videoDevice'

/**
 * One id per app install for the video token (D-04), kept in the secure store so this phone and another device of the
 * same account do not kick each other. Native only: `crypto.randomUUID` is shimmed by the video adapter (`../video`).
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
