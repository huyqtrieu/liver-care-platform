import { type MyRecords, myRecordsSchema } from '@liver-care/contracts'
import { Controller, Get, Inject, Req } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import type { AuthedRequest } from '../identity'
import { patientCards } from '../patients'

@Controller('me')
export class MyRecordsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  /** GET /v1/me/records (M2-L8a): records of the caller's `active` links, as the guard loaded them on this request. */
  @RequirePerm('record:read')
  @Get('records')
  @ZodSerializerDto(myRecordsSchema)
  async list(@Req() { user }: AuthedRequest): Promise<MyRecords> {
    const cards = await patientCards(
      this.db,
      user.links.map((l) => l.patientId),
    )
    const data = user.links.flatMap((l) => {
      const card = cards.get(l.patientId)
      return card ? [{ patientId: l.patientId, ...card, relation: l.relation, basis: l.basis, level: l.level }] : []
    })
    await this.audit.record(this.db, {
      actor: actorOf(user),
      category: 'view',
      action: 'record.list',
      outcome: 'ok',
      detail: { count: data.length },
    })
    return { data }
  }
}
