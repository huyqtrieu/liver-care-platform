import { type AlertDetail, caregiverSchema } from '@liver-care/contracts'
import { Logger } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import type { FieldCrypto } from '../../platform/crypto'
import type { Db } from '../../platform/db'
import { describeError } from '../../platform/logging'
import { patients } from './schema'

const log = new Logger('patients')
type Contact = AlertDetail['emergencyContact']

/**
 * Responsible doctor and emergency contact of one record, for staff acting on a danger alert (M5 D-17). Decrypts that
 * one field, not the address or insurance number; the caller audits the read. A stored contact that
 * cannot be read is null, flagged and logged, so the screen still opens and does not say "none" (HZ-56).
 */
export async function patientContacts(
  db: Pick<Db, 'select'>,
  crypto: Pick<FieldCrypto, 'decrypt'>,
  id: string,
): Promise<{ doctorId: string | null; emergencyContact: Contact; unreadable: boolean }> {
  const [row] = await db
    .select({ doctorId: patients.doctorId, contact: patients.emergencyContactEnc })
    .from(patients)
    .where(eq(patients.id, id))
  if (!row?.contact) return { doctorId: row?.doctorId ?? null, emergencyContact: null, unreadable: false }
  try {
    const contact = caregiverSchema.parse(
      JSON.parse(crypto.decrypt(row.contact, `patients.emergency_contact_enc:${id}`)),
    )
    return { doctorId: row.doctorId, emergencyContact: contact, unreadable: false }
  } catch (err) {
    log.error(`patients.emergency_contact_enc unreadable: ${describeError(err)}`)
    return { doctorId: row.doctorId, emergencyContact: null, unreadable: true }
  }
}
