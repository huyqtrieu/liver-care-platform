import {
  approveLabResultBodySchema,
  type LabResult,
  type LabResultList,
  labResultListQuerySchema,
  labResultListSchema,
  labResultParamsSchema,
  labResultSchema,
  manualLabEntryBodySchema,
  type PendingLabResultList,
  patientDocumentsParamsSchema,
  pendingLabResultListSchema,
  pendingLabResultQuerySchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { LabResultsService } from './lab-results.service'

class ManualLabEntryBody extends createZodDto(manualLabEntryBodySchema) {}
class PatientParams extends createZodDto(patientDocumentsParamsSchema) {}
class LabResultListQuery extends createZodDto(labResultListQuerySchema) {}
class LabResultParams extends createZodDto(labResultParamsSchema) {}
class ApproveLabResultBody extends createZodDto(approveLabResultBodySchema) {}
class PendingLabResultQuery extends createZodDto(pendingLabResultQuerySchema) {}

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

@Controller('lab-results')
export class LabResultsController {
  constructor(private readonly labResults: LabResultsService) {}

  /** GET /v1/lab-results/pending (FR-408, D23): pending manual entries across the caller's scope, staff who approve. */
  @RequirePerm('document:approve')
  @Get('pending')
  @ZodSerializerDto(pendingLabResultListSchema)
  pending(@Query() query: PendingLabResultQuery, @Req() req: AuthedRequest): Promise<PendingLabResultList> {
    return this.labResults.pending(req.user, req.dbNow, query)
  }

  /** POST /v1/lab-results/:id/approve (FR-408, HZ-07): second-person approval with `version`. */
  @RequirePerm('document:approve')
  @Post(':id/approve')
  @HttpCode(200)
  @ZodSerializerDto(labResultSchema)
  approve(
    @Param() { id }: LabResultParams,
    @Body() body: ApproveLabResultBody,
    @Req() req: AuthedRequest,
  ): Promise<LabResult> {
    return this.labResults.approve(req.user, req.dbNow, id, body)
  }
}
