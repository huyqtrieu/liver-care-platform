import { eq } from 'drizzle-orm'
import type { Db } from '../../platform/db'
import { medicalDocuments } from './schema'

/** Who sent a document, to tell that person when the file was refused (M5-L16a, FR-1103). */
export async function documentUploader(
  db: Pick<Db, 'select'>,
  documentId: string,
): Promise<{ by: 'caregiver' | 'staff'; id: string } | undefined> {
  const [row] = await db
    .select({ by: medicalDocuments.uploadedBy, id: medicalDocuments.uploaderId })
    .from(medicalDocuments)
    .where(eq(medicalDocuments.id, documentId))
  return row && { id: row.id, by: row.by === 'staff' ? 'staff' : 'caregiver' }
}
