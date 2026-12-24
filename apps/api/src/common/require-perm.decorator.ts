import type { Perm } from '@liver-care/core'
import { SetMetadata } from '@nestjs/common'

export const REQUIRE_PERM_KEY = 'requirePerm'
/**
 * The role permissions a route accepts, any one suffices (SRS 6.7 / `PERMS`; a list for routes shared by caregivers and
 * staff, M4 D-09). Stored as an array. Routes with neither this nor @Public() answer 403.
 */
export const RequirePerm = (...perms: [Perm, ...Perm[]]): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRE_PERM_KEY, perms)
