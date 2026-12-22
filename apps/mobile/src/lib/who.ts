import { auth, type Patient, scoreKind } from '@liver-care/core'

/** Children (PELD age band) get the stool card and "bé"; adults do not. */
export const isChild = (p: Pick<Patient, 'dob'>) => scoreKind(p) === 'PELD'

/**
 * The signed-in user is this patient. Comes from the signed-in link (basis 'self'), never from
 * caregiver.relation: a husband managing his wife's record must not read "anh" about her.
 * Patient side only; staff screens must not use it (staff have no links).
 */
export const isSelf = (p: Pick<Patient, 'id'>) =>
  auth.get()?.links.some((l) => l.patientId === p.id && l.basis === 'self') ?? false

/**
 * How copy refers to the patient: "bé" for a child, "anh"/"chị" when an adult reads
 * about themselves, "người bệnh" when a relative manages an adult's account.
 */
export function who(p: Pick<Patient, 'id' | 'dob' | 'sex'>): string {
  if (isChild(p)) return 'bé'
  if (isSelf(p)) return p.sex === 'nam' ? 'anh' : 'chị'
  return 'người bệnh'
}

/** Sentence-initial form of who(). */
export const whoTitle = (p: Pick<Patient, 'id' | 'dob' | 'sex'>) => {
  const w = who(p)
  return w.charAt(0).toUpperCase() + w.slice(1)
}
