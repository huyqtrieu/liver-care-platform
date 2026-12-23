import { type accountStatusSchema, type MeResponse, meSchema, type roleSchema } from '@liver-care/contracts'
import type { AccountStatus, Role } from '@liver-care/core'
import { Controller, Get, Req } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import type { z } from 'zod'
import { Authenticated } from '../../common/authenticated.decorator'
import type { AuthedRequest } from './jwt.strategy'

// The contract enums are copies of core's Role / AccountStatus: fail the build if either side drifts.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
const contractsMatchCore: [
  Same<z.infer<typeof roleSchema>, Role>,
  Same<z.infer<typeof accountStatusSchema>, AccountStatus>,
] = [true, true]
void contractsMatchCore

@Controller()
export class MeController {
  /** GET /v1/me (M2-L4a, FR-1006): the guard's fresh `Me`, mapped field by field so grants and links never leave. */
  @Authenticated()
  @Get('me')
  @ZodSerializerDto(meSchema)
  me(@Req() { user }: AuthedRequest): MeResponse {
    return { role: user.role, status: user.status, name: user.name, teamIds: user.teamIds }
  }
}
