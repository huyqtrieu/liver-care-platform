import { roleLabel } from './labels'
import type { Role } from './types'

/*
 * Web/app video room helpers (M4-L10; FR-1301, FR-1302; D-21, D-29, D-35; HZ-63, HZ-64). Wording: proposal, pending PO +
 * khoa (D-28). Safety logic: sign-off by CSO + khoa pending (gate before UAT M7).
 */

/** Access basis the API puts in the participant attributes (L7a, D-35). */
export const accessBasisLabel: Record<string, string> = {
  team: 'Nhóm điều trị',
  head: 'Trưởng khoa',
  breakGlass: 'Truy cập khẩn cấp (break-glass)',
  caregiver: 'Người chăm sóc',
}

/** D-29: what happens when the visit does not take place on video. */
export const VIDEO_CALLBACK_NOTE = 'Khi buổi khám video lỗi hoặc không diễn ra, khoa sẽ gọi điện lại cho gia đình.'

export interface RoomParticipant {
  name: string
  role: string
  basis: string
}

/**
 * One line of the "người trong phòng" list from what the server signed into the token (D-21, D-35): attributes the
 * client cannot set (`canUpdateOwnMetadata: false`). Missing or unknown values say so instead of guessing.
 */
export function roomParticipant(name: string | undefined, attributes: Readonly<Record<string, string>> = {}) {
  const { role = '', accessBasis = '' } = attributes
  return {
    name: name?.trim() || 'Không rõ tên',
    role: Object.hasOwn(roleLabel, role) ? roleLabel[role as Role] : 'Không rõ vai trò',
    basis: Object.hasOwn(accessBasisLabel, accessBasis) ? accessBasisLabel[accessBasis] : 'Không rõ căn cứ truy cập',
  } satisfies RoomParticipant
}
