import { type accountStatusSchema, type MeResponse, meSchema, type roleSchema } from '@liver-care/contracts'
import type { AccountStatus, Role } from '@liver-care/core'
import { Controller, Get, Inject, Req } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import type { z } from 'zod'
import { Authenticated } from '../../common/authenticated.decorator'
import { DB, type Db } from '../../platform/db'
import { VIDEO, type VideoProvider } from '../../platform/video'
import { patientCodes } from '../patients'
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
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(VIDEO) private readonly video: VideoProvider | null,
  ) {}

  /**
   * GET /v1/me (M2-L4a, FR-1006; `id` M3.14): the guard's fresh `Me`, mapped field by field so grants and links never leave; a
   * caregiver gets the record codes of the `active` links (M2-L8a).
   */
  @Authenticated()
  @Get('me')
  @ZodSerializerDto(meSchema)
  async me(@Req() { user }: AuthedRequest): Promise<MeResponse> {
    const codes = await patientCodes(
      this.db,
      user.links.map((l) => l.patientId),
    )
    return {
      id: user.id,
      role: user.role,
      status: user.status,
      name: user.name,
      teamIds: user.teamIds,
      patientCodes: user.links.flatMap((l) => codes.get(l.patientId) ?? []),
      videoEnabled: this.video !== null,
    }
  }
}
