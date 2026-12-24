import { z } from 'zod'

/**
 * `PUT /me/push-token` (FR-1201, M5-L17a, D-27): this phone may receive the caller's notifications. Bound to the session
 * that sends it. A token that belonged to another account moves to this one.
 */
export const pushTokenBodySchema = z.strictObject({
  /** As the push provider gave it; the API refuses one that is not in that provider's form (ADR-019). */
  token: z.string().min(1).max(250),
  platform: z.enum(['ios', 'android']),
})
export type PushTokenBody = z.input<typeof pushTokenBodySchema>

/** Kept on the phone: removes this registration, and only this one, when signing out had no network. */
export const pushRegistrationSchema = z.object({ removeKey: z.string().min(1) })
export type PushRegistration = z.infer<typeof pushRegistrationSchema>

/** `POST /push-tokens/remove`: no session needed, it can only take a phone off the list. Always 204. */
export const pushTokenRemoveBodySchema = z.strictObject({ removeKey: z.string().min(20).max(200) })
export type PushTokenRemoveBody = z.input<typeof pushTokenRemoveBodySchema>
