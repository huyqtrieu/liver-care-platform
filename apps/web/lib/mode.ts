import { DEMO_IDS, type Role } from '@liver-care/core'

/** M2-L4: real sign-in through the BFF when the server has API_BASE_URL (next.config.ts sets the flag at build). */
export const REAL_AUTH = process.env.NEXT_PUBLIC_BFF === '1'

/**
 * Screens still read the prototype mock (GAP-28): after a real sign-in they run as the mock account of the same role,
 * under the real name, with a "Dữ liệu mẫu" banner (decision of the project owner, 2026-12-23). Removed slice by slice.
 */
export const MOCK_FOR_ROLE: Partial<Record<Role, string>> = {
  head: DEMO_IDS.d1,
  doctor: DEMO_IDS.d2,
  nurse: DEMO_IDS.n1,
  admin: DEMO_IDS.a1,
}
