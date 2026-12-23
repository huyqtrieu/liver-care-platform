import {
  type PatientDetail,
  type PatientList,
  type PatientTeamResult,
  patientDetailSchema,
  patientListQuerySchema,
  patientListSchema,
  patientParamsSchema,
  patientTeamBodySchema,
  patientTeamResultSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, Param, Patch, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { PatientsService } from './patients.service'

class PatientListQuery extends createZodDto(patientListQuerySchema) {}
class PatientParams extends createZodDto(patientParamsSchema) {}
class PatientTeamBody extends createZodDto(patientTeamBodySchema) {}

@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @RequirePerm('record:read')
  @Get()
  @ZodSerializerDto(patientListSchema)
  findAll(@Query() query: PatientListQuery, @Req() req: AuthedRequest): Promise<PatientList> {
    return this.patientsService.findAll(req.user, req.dbNow, query)
  }

  @RequirePerm('record:read')
  @Get(':id')
  @ZodSerializerDto(patientDetailSchema)
  findOne(@Param() { id }: PatientParams, @Req() req: AuthedRequest): Promise<PatientDetail> {
    return this.patientsService.findOne(req.user, req.dbNow, id)
  }

  /** PATCH /v1/patients/:id/team (FR-902, M2-L11): head only (`patient:assign`). */
  @RequirePerm('patient:assign')
  @Patch(':id/team')
  @ZodSerializerDto(patientTeamResultSchema)
  assignTeam(
    @Param() { id }: PatientParams,
    @Body() body: PatientTeamBody,
    @Req() req: AuthedRequest,
  ): Promise<PatientTeamResult> {
    return this.patientsService.assignTeam(req.user, id, body)
  }
}
