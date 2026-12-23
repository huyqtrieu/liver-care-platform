import { z } from 'zod'
import { idSchema } from '../common/ids'
import { defineEvent } from './envelope'

/**
 * FR-901/FR-902 (M2-L15a): a head approved the care teams of a staff member. `teamIds` is the whole new set (empty =
 * no team). The `access` module owns `team_members` and applies it; `aggregateVersion` orders approvals per staff.
 */
export const staffTeamsApprovedEvent = defineEvent(
  'identity.staffTeamsApproved',
  1,
  z.object({ staffId: idSchema, teamIds: z.array(idSchema).max(50) }),
)
