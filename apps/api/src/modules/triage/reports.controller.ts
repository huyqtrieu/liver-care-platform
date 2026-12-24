import {
  createSymptomReportBodySchema,
  pageQuerySchema,
  type SymptomQueue,
  type SymptomReport,
  type SymptomReportList,
  symptomQueueSchema,
  symptomReportListSchema,
  symptomReportParamsSchema,
  symptomReportQuerySchema,
  symptomReportSchema,
  symptomReviewBodySchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import type { ReportBody } from './classify'
import { ReportsService } from './reports.service'

class ReportParams extends createZodDto(symptomReportParamsSchema) {}
class ReportQuery extends createZodDto(symptomReportQuerySchema) {}
class PageQuery extends createZodDto(pageQuerySchema) {}
class ReviewBody extends createZodDto(symptomReviewBodySchema) {}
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

  /** GET /v1/patients/:id/symptoms (FR-204): linked caregivers included. */
  @RequirePerm('record:read')
  @Get('patients/:id/symptoms')
  @ZodSerializerDto(symptomReportListSchema)
  history(
    @Param() { id }: ReportParams,
    @Query() query: PageQuery,
    @Req() req: AuthedRequest,
    @Headers('x-activity') activity?: string,
  ): Promise<SymptomReportList> {
    return this.reports.history(req.user, req.dbNow, id, query, activity === 'passive')
  }

  /** GET /v1/symptom-reports (FR-205). */
  @RequirePerm('symptom:review')
  @Get('symptom-reports')
  @ZodSerializerDto(symptomQueueSchema)
  queue(
    @Query() query: PageQuery,
    @Req() req: AuthedRequest,
    @Headers('x-activity') activity?: string,
  ): Promise<SymptomQueue> {
    return this.reports.queue(req.user, req.dbNow, query, activity === 'passive')
  }

  /** POST /v1/symptom-reports/:id/review (FR-205, FR-1207, D-14). */
  @RequirePerm('symptom:review')
  @Post('symptom-reports/:id/review')
  @HttpCode(200)
  @ZodSerializerDto(symptomReportSchema)
  review(@Param() { id }: ReportParams, @Body() body: ReviewBody, @Req() req: AuthedRequest): Promise<SymptomReport> {
    return this.reports.review(req.user, req.dbNow, id, body)
  }
}
