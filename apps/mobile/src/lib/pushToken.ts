import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'

/*
 * Push adapter of the app (ADR-019): the only app code that asks a push provider for this phone's token. It must be the
 * provider the API sends with (`PUSH_PROVIDER`); another provider replaces this file.
 */

// Set with the store accounts (G4); without it Expo gives no token.
const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId

export const canPushHere = !!projectId

export const pushToken = async (): Promise<string> => (await Notifications.getExpoPushTokenAsync({ projectId })).data
