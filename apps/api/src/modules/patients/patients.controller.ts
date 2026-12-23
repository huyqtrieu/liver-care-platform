import {
  type PatientDetail,
  type PatientList,
  patientListQuerySchema,
  patientParamsSchema,
} from '@liver-care/contracts'
import { Controller, Get, Param, Query } from '@nestjs/common'
import { createZodDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import { PatientsService } from './patients.service'

class PatientListQuery extends createZodDto(patientListQuerySchema) {}
class PatientParams extends createZodDto(patientParamsSchema) {}

@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @RequirePerm('record:read')
  @Get()
  findAll(@Query() query: PatientListQuery): PatientList {
    return this.patientsService.findAll(query)
  }

  @RequirePerm('record:read')
  @Get(':id')
  findOne(@Param() { id }: PatientParams): PatientDetail {
    return this.patientsService.findOne(id)
  }
}
