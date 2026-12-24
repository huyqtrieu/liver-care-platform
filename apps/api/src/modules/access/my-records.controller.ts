import { type MyRecords, myRecordParamsSchema, myRecordsSchema, recordConsentBodySchema } from '@liver-care/contracts'
import { Body, Controller, Get, Headers, HttpCode, Inject, Param, Post, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { auditThisView } from '../../common/passive-views'
import { RequirePerm } from '../../common/require-perm.decorator'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import type { AuthedRequest } from '../identity'
import { patientCards } from '../patients'
import { ConsentsService } from './consents.service'

class RecordParams extends createZodDto(myRecordParamsSchema) {}
class RecordConsentBody extends createZodDto(recordConsentBodySchema) {}

@Controller('me')
export class MyRecordsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    private readonly consents: ConsentsService,
  ) {}

  /** GET /v1/me/records (M2-L8a): records of the caller's `active` links, as the guard loaded them on this request. */
  @RequirePerm('record:read')
  @Get('records')
  @ZodSerializerDto(myRecordsSchema)
  async list(@Req() { user, dbNow }: AuthedRequest, @Headers('x-activity') activity?: string): Promise<MyRecords> {
    const cards = await patientCards(
      this.db,
      user.links.map((l) => l.patientId),
    )
    const needed = new Map(
      await Promise.all(
        user.links.map(async (l) => [l.patientId, await this.consents.needed(user, l.patientId)] as const),
      ),
    )
    const data = user.links.flatMap((l) => {
      const card = cards.get(l.patientId)
      return card
        ? [
            {
              patientId: l.patientId,
              code: card.code,
              name: card.name,
              dob: card.dob,
              relation: l.relation,
              basis: l.basis,
              level: l.level,
              consentNeeded: needed.get(l.patientId) ?? false,
            },
          ]
        : []
    })
    if (auditThisView(activity === 'passive', user.id, 'record.list', dbNow))
      await this.audit.record(this.db, {
        actor: actorOf(user),
        category: 'view',
        action: 'record.list',
        outcome: 'ok',
        detail: { count: data.length },
      })
    return { data }
  }

  /** POST /v1/me/records/:patientId/consents (FR-1601, M2-L17): the first consent of one record, from the app. */
  @RequirePerm('consent:manage')
  @Post('records/:patientId/consents')
  @HttpCode(201)
  give(@Param() { patientId }: RecordParams, @Body() body: RecordConsentBody, @Req() { user }: AuthedRequest) {
    return this.consents.give(user, patientId, body)
  }
}
