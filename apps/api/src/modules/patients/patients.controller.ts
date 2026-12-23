import {
  type PatientDetail,
  type PatientImportResult,
  type PatientList,
  type PatientTeamResult,
  patientCreateBodySchema,
  patientDetailSchema,
  patientImportBodySchema,
  patientImportResultSchema,
  patientListQuerySchema,
  patientListSchema,
  patientParamsSchema,
  patientTeamBodySchema,
  patientTeamResultSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { PatientIntakeService } from './intake.service'
import { PatientsService } from './patients.service'

class PatientListQuery extends createZodDto(patientListQuerySchema) {}
class PatientParams extends createZodDto(patientParamsSchema) {}
class PatientTeamBody extends createZodDto(patientTeamBodySchema) {}
class PatientCreateBody extends createZodDto(patientCreateBodySchema) {}
class PatientImportBody extends createZodDto(patientImportBodySchema) {}

@Controller('patients')
export class PatientsController {
  constructor(
    private readonly patientsService: PatientsService,
    private readonly intake: PatientIntakeService,
  ) {}

  /** POST /v1/patients (FR-109, M2-L16): nurse, doctor, head. */
  @RequirePerm('patient:create')
  @Post()
  @HttpCode(201)
  @ZodSerializerDto(patientDetailSchema)
  create(@Body() body: PatientCreateBody, @Req() req: AuthedRequest): Promise<PatientDetail> {
    return this.intake.create(req.user, body)
  }

  /** POST /v1/patients/import (FR-109, M2-L16): CSV in the interim template; failed rows listed, the rest created. */
  @RequirePerm('patient:create')
  @Post('import')
  @HttpCode(200)
  @ZodSerializerDto(patientImportResultSchema)
  import(@Body() { csv }: PatientImportBody, @Req() req: AuthedRequest): Promise<PatientImportResult> {
    return this.intake.import(req.user, csv)
  }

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
