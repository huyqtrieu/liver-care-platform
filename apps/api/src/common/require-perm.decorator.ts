import type { Perm } from '@liver-care/core'
import { SetMetadata } from '@nestjs/common'

export const REQUIRE_PERM_KEY = 'requirePerm'
/** The role permission a route needs (SRS 6.7 / `PERMS`). Routes with neither this nor @Public() answer 403. */
export const RequirePerm = (perm: Perm): MethodDecorator & ClassDecorator => SetMetadata(REQUIRE_PERM_KEY, perm)
