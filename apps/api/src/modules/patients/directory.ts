import type { FieldCrypto } from '../../platform/crypto'
import type { Db } from '../../platform/db'
import { patients } from './schema'

export type DirectoryEntry = {
  code: string
  name: string
  dob: string
  teamId: string
  /** Emergency contact name; null when none; undefined when it could not be read (D26: count undetermined). */
  contactName: string | null | undefined
}

/**
 * Every record hospital-wide with the identity fields an AI-read sheet is checked against (HZ-18, D26 sibling count).
 * Decrypts the emergency contact: the only place a mother's name may sit on a record without a caregiver account.
 */
export async function patientDirectory(
  db: Pick<Db, 'select'>,
  crypto: Pick<FieldCrypto, 'decrypt'>,
): Promise<Map<string, DirectoryEntry>> {
  // shortcut: whole table per call, fine at one hospital's patient count; add a blind index of contact names past ~10k.
  const rows = await db
    .select({
      id: patients.id,
      code: patients.code,
      name: patients.name,
      dob: patients.dob,
      teamId: patients.teamId,
      contact: patients.emergencyContactEnc,
    })
    .from(patients)
  const contactName = (id: string, cipher: string | null): string | null | undefined => {
    if (!cipher) return null
    try {
      const name: unknown = JSON.parse(crypto.decrypt(cipher, `patients.emergency_contact_enc:${id}`)).name
      return typeof name === 'string' && name.trim() ? name : null
    } catch {
      return undefined
    }
  }
  return new Map(rows.map(({ id, contact, ...r }) => [id, { ...r, contactName: contactName(id, contact) }]))
}
