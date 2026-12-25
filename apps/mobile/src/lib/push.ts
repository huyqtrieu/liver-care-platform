import type { PushRegistration } from '@liver-care/contracts'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import * as SecureStore from 'expo-secure-store'
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { api, publicApi } from './api/client'
import { channels, HERE, permission } from './notify'

/**
 * Push on this phone (M5-L18, FR-1201, D-27, D-28). Off unless the build sets EXPO_PUBLIC_PUSH=1, which waits for G3:
 * asking Expo for a token already sends data abroad, so with the flag off nothing here calls Expo.
 */
export const PUSH = HERE && process.env.EXPO_PUBLIC_PUSH === '1'

const KEY = 'lc.pushKey'
const GONE = 'lc.pushGone'
const HERE_ONLY = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
// A sign-out outdates a registration that is still on its way.
let session = 0

const gone = async (): Promise<string[]> => {
  try {
    return JSON.parse((await SecureStore.getItemAsync(GONE)) ?? '[]') as string[]
  } catch {
    return []
  }
}
const keepGone = (keys: string[]) =>
  keys.length ? SecureStore.setItemAsync(GONE, JSON.stringify(keys), HERE_ONLY) : SecureStore.deleteItemAsync(GONE)

/** Registrations left behind by a sign-out: tried at every start and return, signed in or not, until the server took them. */
export async function settlePush(): Promise<void> {
  if (!PUSH) return
  const keys = await gone()
  if (!keys.length) return
  const left: string[] = []
  for (const removeKey of keys)
    await publicApi('/v1/push-tokens/remove', { body: { removeKey } }).catch(() => left.push(removeKey))
  // One signed out meanwhile may have been added.
  await keepGone((await gone()).filter((k) => !keys.includes(k) || left.includes(k)))
}

/** At each start and return of a signed-in app: the server keeps only phones it has heard from lately. */
export async function registerPush(): Promise<void> {
  if (!PUSH) return
  const mine = session
  try {
    await settlePush()
    // Set with the store accounts (G4); without it Expo gives no token.
    const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId
    if (!projectId || (await permission()) !== 'granted' || mine !== session) return
    await channels()
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
    if (mine !== session) return
    const platform = Platform.OS === 'ios' ? 'ios' : 'android'
    const { removeKey } = await api<PushRegistration>('/v1/me/push-token', {
      method: 'PUT',
      body: { token, platform },
      kind: 'background',
    })
    if (mine === session) await SecureStore.setItemAsync(KEY, removeKey, HERE_ONLY)
    else await keepGone([...(await gone()), removeKey]).then(settlePush)
  } catch {
    // Tried again the next time the app comes to the front.
  }
}

/**
 * The server takes the phone off together with the session, but not when it was not reached, or when the phone is still
 * registered under an earlier session (12 h cap). So the key is always sent, until it was taken.
 */
export async function pushSignedOut(): Promise<void> {
  if (!PUSH) return
  session++
  try {
    const key = await SecureStore.getItemAsync(KEY)
    await SecureStore.deleteItemAsync(KEY)
    if (key) await keepGone([...(await gone()), key])
    await settlePush()
  } catch {
    // An unreadable store: the server drops the phone by age (PUSH_TOKEN_MAX_AGE_DAYS).
  }
}

/** For the layouts: registers the phone for whoever is signed in. */
export function usePush(uid: string | undefined) {
  useEffect(() => {
    if (!uid || !PUSH) return
    void registerPush()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void registerPush()
    })
    return () => sub.remove()
  }, [uid])
}
