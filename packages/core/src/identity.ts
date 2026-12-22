import type { Patient, ReadIdentity } from './types'

/*
 * Identity check before AI-read values enter a record (clinical safety).
 * A sheet filed to the wrong patient is worse than no sheet, so any mismatch blocks approval with no override.
 */

export type IdMatch = 'match' | 'unsure' | 'mismatch'

export interface IdentityCheck {
  name: IdMatch
  dob: IdMatch
  code: IdMatch
  /** A code was printed but not in our GN-/GH- format (another lab's PID). */
  codeOutside: boolean
  blocked: boolean
  needsTick: boolean
}

/** Lowercase, NFC, collapse spaces. Strips diacritics (đ → d too) only when the sheet has none (ALL-CAPS ASCII sheets). */
export function normName(s: string, sheetHasDiacritics: boolean): string {
  const t = s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
  return sheetHasDiacritics ? t : t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
}

const OUR_CODE = /^G[NH]-\d{4}$/

export function identityCheck(
  p: Pick<Patient, 'name' | 'dob' | 'code' | 'caregiver'>,
  r?: ReadIdentity,
): IdentityCheck {
  let name: IdMatch = 'unsure'
  if (r?.name?.trim()) {
    const dia = /[^\x00-\x7F]/.test(r.name)
    const sheet = normName(r.name, dia)
    // Infant sheets often print the mother's name instead: "CON BÀ NGUYỄN THỊ HẠNH".
    const parent = sheet.match(/^con (?:bà|chị|của|ba|chi|cua) (.+)$/)?.[1]
    name =
      sheet === normName(p.name, dia) || (parent !== undefined && parent === normName(p.caregiver.name, dia))
        ? 'match'
        : 'mismatch'
  }

  let dob: IdMatch = 'unsure'
  if (r?.dob) dob = r.dob.slice(0, 10) === p.dob.slice(0, 10) ? 'match' : 'mismatch'
  else if (r?.birthYear !== undefined) dob = r.birthYear === Number(p.dob.slice(0, 4)) ? 'match' : 'mismatch'

  let code: IdMatch = 'unsure'
  let codeOutside = false
  const c = r?.code?.trim().toUpperCase()
  if (c && OUR_CODE.test(c)) code = c === p.code ? 'match' : 'mismatch'
  else if (c) codeOutside = true

  const blocked = name === 'mismatch' || dob === 'mismatch' || code === 'mismatch'
  const needsTick = !blocked && !(name === 'match' && (dob === 'match' || code === 'match'))
  return { name, dob, code, codeOutside, blocked, needsTick }
}
