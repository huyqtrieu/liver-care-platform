import { type AlertDetail, caregiverSchema } from '@liver-care/contracts'
import { eq } from 'drizzle-orm'
import type { FieldCrypto } from '../../platform/crypto'
import type { Db } from '../../platform/db'
import { patients } from './schema'

/**
 * Responsible doctor and emergency contact of one record, for staff acting on a danger alert (M5 D-17). Decrypts that
 * one field, not the address or insurance number; the caller audits the read. Unreadable = null, so the alert opens.
 */
export async function patientContacts(
  db: Pick<Db, 'select'>,
  crypto: Pick<FieldCrypto, 'decrypt'>,
  id: string,
): Promise<{ doctorId: string | null; emergencyContact: AlertDetail['emergencyContact'] }> {
  const [row] = await db
    .select({ doctorId: patients.doctorId, contact: patients.emergencyContactEnc })
    .from(patients)
    .where(eq(patients.id, id))
  if (!row?.contact) return { doctorId: row?.doctorId ?? null, emergencyContact: null }
  try {
    const contact = caregiverSchema.parse(
      JSON.parse(crypto.decrypt(row.contact, `patients.emergency_contact_enc:${id}`)),
    )
    return { doctorId: row.doctorId, emergencyContact: contact }
  } catch {
    return { doctorId: row.doctorId, emergencyContact: null }
  }
}
