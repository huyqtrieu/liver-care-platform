import type { MeResponse } from '@liver-care/contracts'
import { bff } from './fetch'

/** `session: false` when no session is a normal answer (page load), not a session that just ended. */
export const getMe = (session = true) => bff<MeResponse>('/api/me', { session })
