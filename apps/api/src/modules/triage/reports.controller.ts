import {
  createSymptomReportBodySchema,
  type SymptomReport,
  symptomReportParamsSchema,
  symptomReportQuerySchema,
  symptomReportSchema,
} from '@liver-care/contracts'
import { Body, Controller, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import type { ReportBody } from './classify'
import { ReportsService } from './reports.service'

class ReportParams extends createZodDto(symptomReportParamsSchema) {}
class ReportQuery extends createZodDto(symptomReportQuerySchema) {}
class CreateReportBody extends createZodDto(createSymptomReportBodySchema) {}

@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** POST /v1/patients/:id/symptoms (FR-201, FR-209, FR-1207). */
  @RequirePerm('symptom:report')
  @Post('patients/:id/symptoms')
  @HttpCode(200)
  @ZodSerializerDto(symptomReportSchema)
  submit(
    @Param() { id }: ReportParams,
    @Query() _query: ReportQuery,
    @Body() body: CreateReportBody,
    @Req() req: AuthedRequest,
    @Headers('idempotency-key') key?: string,
  ): Promise<SymptomReport> {
    return this.reports.submit(req.user, req.dbNow, id, key, body as ReportBody)
  }
}
