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
  /** A code was printed that is neither this record's nor in our formats (another lab's PID). */
  codeOutside: boolean
  blocked: boolean
  needsTick: boolean
  /** How the name matched: the child's own name, or only the mother's/caregiver's ("CON BÀ …", D26); null otherwise. */
  nameVia: 'child' | 'parent' | null
}

/** Lowercase, NFC, collapse spaces. Strips diacritics (đ → d too) only when the sheet has none (ALL-CAPS ASCII sheets). */
export function normName(s: string, sheetHasDiacritics: boolean): string {
  const t = s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
  return sheetHasDiacritics ? t : t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
}

const OUR_CODE = /^G[NH]-\d{4}$/
/** GN-/GH- codes, or server-made ones (FR-109): prefix + at least 6 digits. An empty prefix would claim any lab's PID. */
const isOurCode = (code: string, prefix: string) =>
  OUR_CODE.test(code) || (prefix !== '' && code.startsWith(prefix) && /^\d{6,}$/.test(code.slice(prefix.length)))
const hasNonAscii = (s: string) => [...s].some((c) => c.charCodeAt(0) > 0x7f)
// Infant sheets often print the mother's name instead: "CON BÀ NGUYỄN THỊ HẠNH".
const PARENT = /^con (?:bà|chị|của|ba|chi|cua) (.+)$/

/** Whether a "CON BÀ …" sheet name names this mother/caregiver (D26 counts records with it hospital-wide). */
export function parentMatches(sheetName: string, caregiverName: string): boolean {
  const dia = hasNonAscii(sheetName)
  const parent = normName(sheetName, dia).match(PARENT)?.[1]
  return parent !== undefined && parent === normName(caregiverName, dia)
}

export function identityCheck(
  p: Pick<Patient, 'name' | 'dob' | 'code' | 'caregiver'>,
  r?: ReadIdentity,
  codePrefix = 'HS-',
): IdentityCheck {
  let name: IdMatch = 'unsure'
  let nameVia: IdentityCheck['nameVia'] = null
  if (r?.name?.trim()) {
    const dia = hasNonAscii(r.name)
    if (normName(r.name, dia) === normName(p.name, dia)) nameVia = 'child'
    else if (parentMatches(r.name, p.caregiver.name)) nameVia = 'parent'
    name = nameVia ? 'match' : 'mismatch'
  }

  let dob: IdMatch = 'unsure'
  if (r?.dob) dob = r.dob.slice(0, 10) === p.dob.slice(0, 10) ? 'match' : 'mismatch'
  else if (r?.birthYear !== undefined) dob = r.birthYear === Number(p.dob.slice(0, 4)) ? 'match' : 'mismatch'

  let code: IdMatch = 'unsure'
  let codeOutside = false
  const c = r?.code?.trim().toUpperCase()
  if (c && c === p.code.trim().toUpperCase()) code = 'match'
  else if (c && isOurCode(c, codePrefix.toUpperCase())) code = 'mismatch'
  else if (c) codeOutside = true

  const blocked = name === 'mismatch' || dob === 'mismatch' || code === 'mismatch'
  const needsTick = !blocked && !(name === 'match' && (dob === 'match' || code === 'match'))
  return { name, dob, code, codeOutside, blocked, needsTick, nameVia }
}
