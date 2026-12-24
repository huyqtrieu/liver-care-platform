import {
  type AlertDetail,
  type AlertSummary,
  alertDetailSchema,
  alertParamsSchema,
  alertSummarySchema,
  type SymptomReportDetail,
  symptomReportDetailSchema,
  symptomReportParamsSchema,
} from '@liver-care/contracts'
import { Controller, Get, Param, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { AlertDetailService } from './alert-detail.service'

class AlertParams extends createZodDto(alertParamsSchema) {}

@RequirePerm('alert:ack')
@Controller('alerts')
export class AlertDetailController {
  constructor(private readonly alerts: AlertDetailService) {}

  /** GET /v1/alerts/summary (FR-205, FR-1207). Before `:id`, or it would be read as one. */
  @Get('summary')
  @ZodSerializerDto(alertSummarySchema)
  summary(@Req() req: AuthedRequest): Promise<AlertSummary> {
    return this.alerts.summary(req.user, req.dbNow)
  }

  /** GET /v1/alerts/:id (FR-1207, FR-1702, D-17). */
  @Get(':id')
  @ZodSerializerDto(alertDetailSchema)
  detail(@Param() { id }: AlertParams, @Req() req: AuthedRequest): Promise<AlertDetail> {
    return this.alerts.alert(req.user, req.dbNow, id)
  }
}

class ReportParams extends createZodDto(symptomReportParamsSchema) {}

@RequirePerm('symptom:review')
@Controller('symptom-reports')
export class ReportDetailController {
  constructor(private readonly details: AlertDetailService) {}

  /** GET /v1/symptom-reports/:id (FR-205, D-17). */
  @Get(':id')
  @ZodSerializerDto(symptomReportDetailSchema)
  detail(@Param() { id }: ReportParams, @Req() req: AuthedRequest): Promise<SymptomReportDetail> {
    return this.details.report(req.user, req.dbNow, id)
  }
}
