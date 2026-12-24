import {
  type AlertList,
  type AlertResult,
  alertListQuerySchema,
  alertListSchema,
  alertParamsSchema,
  alertSchema,
} from '@liver-care/contracts'
import { Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { AlertsService } from './alerts.service'

class AlertListQuery extends createZodDto(alertListQuerySchema) {}
class AlertParams extends createZodDto(alertParamsSchema) {}

// `GET /alerts/:id` and `GET /alerts/summary` need report data, so the `triage` module serves them (M5-L7a).
@RequirePerm('alert:ack')
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  /** GET /v1/alerts (FR-1207, FR-1702). */
  @Get()
  @ZodSerializerDto(alertListSchema)
  list(
    @Query() query: AlertListQuery,
    @Req() req: AuthedRequest,
    @Headers('x-activity') activity?: string,
  ): Promise<AlertList> {
    return this.alerts.list(req.user, req.dbNow, query, activity === 'passive')
  }

  /** POST /v1/alerts/:id/ack (SRS 4.1e). */
  @Post(':id/ack')
  @HttpCode(200)
  @ZodSerializerDto(alertSchema)
  ack(@Param() { id }: AlertParams, @Req() req: AuthedRequest): Promise<AlertResult> {
    return this.alerts.ack(req.user, req.dbNow, id)
  }
}
