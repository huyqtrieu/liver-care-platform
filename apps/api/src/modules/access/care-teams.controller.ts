import { type CareTeamList, careTeamListSchema } from '@liver-care/contracts'
import { Controller, Get, Inject, Req } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import { DB, type Db } from '../../platform/db'
import type { AuthedRequest } from '../identity'
import { teamRoster } from './teams'

@Controller('care-teams')
export class CareTeamsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** GET /v1/care-teams (M2-L16): names for the team picker of the new-record form. */
  @RequirePerm('patient:create')
  @Get()
  @ZodSerializerDto(careTeamListSchema)
  async list(@Req() req: AuthedRequest): Promise<CareTeamList> {
    const teams = await teamRoster(this.db)
    return { data: teams.map((t) => ({ id: t.id, name: t.name, member: t.staffIds.includes(req.user.id) })) }
  }
}
