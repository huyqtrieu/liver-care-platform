import { z } from 'zod'
import { idSchema, patientIdSchema } from '../common/ids'

/**
 * M2-L11 (HZ-58, beyond SRS — owner decision 2026-12-22, pending PO + CSO): care teams by how many active clinical
 * staff (nurse/doctor) they still have. Counts only: admin may read it (`report:view`).
 */
export const teamCoverageSchema = z.object({
  data: z.array(
    z.object({
      teamId: idSchema,
      teamName: z.string().min(1),
      activeClinicalStaff: z.number().int().min(0),
      patientCount: z.number().int().min(0),
    }),
  ),
})
export type TeamCoverage = z.infer<typeof teamCoverageSchema>

/** Patients of teams with no active clinical staff, for the head to reassign (`patient:assign`; admin → 403). */
export const uncoveredPatientsSchema = z.object({
  data: z.array(
    z.object({
      teamId: idSchema,
      teamName: z.string().min(1),
      patients: z.array(
        z.object({ id: patientIdSchema, code: z.string().min(1), name: z.string().min(1), version: z.number().int() }),
      ),
    }),
  ),
})
export type UncoveredPatients = z.infer<typeof uncoveredPatientsSchema>
