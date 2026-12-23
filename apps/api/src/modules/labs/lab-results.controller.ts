import {
  type LabResult,
  type LabResultList,
  labResultListQuerySchema,
  labResultListSchema,
  labResultSchema,
  manualLabEntryBodySchema,
  patientDocumentsParamsSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { LabResultsService } from './lab-results.service'

class ManualLabEntryBody extends createZodDto(manualLabEntryBodySchema) {}
class PatientParams extends createZodDto(patientDocumentsParamsSchema) {}
class LabResultListQuery extends createZodDto(labResultListQuerySchema) {}

@Controller('patients/:id/lab-results')
export class PatientLabResultsController {
  constructor(private readonly labResults: LabResultsService) {}

  /** POST /v1/patients/:id/lab-results (FR-408): manual entry; `pending` while dual control is on (D23). */
  @RequirePerm('record:edit')
  @Post()
  @HttpCode(201)
  @ZodSerializerDto(labResultSchema)
  create(
    @Param() { id }: PatientParams,
    @Body() body: ManualLabEntryBody,
    @Req() req: AuthedRequest,
  ): Promise<LabResult> {
    return this.labResults.create(req.user, req.dbNow, id, body)
  }

  /** GET /v1/patients/:id/lab-results (ADR-014): approved values by default; pending only on `status=pending`. */
  @RequirePerm('record:read')
  @Get()
  @ZodSerializerDto(labResultListSchema)
  list(
    @Param() { id }: PatientParams,
    @Query() query: LabResultListQuery,
    @Req() req: AuthedRequest,
  ): Promise<LabResultList> {
    return this.labResults.list(req.user, req.dbNow, id, query)
  }
}
