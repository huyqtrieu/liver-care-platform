import {
  type PatientDetail,
  type PatientList,
  patientListQuerySchema,
  patientParamsSchema,
} from '@liver-care/contracts'
import { Controller, Get, Param, Query } from '@nestjs/common'
import { createZodDto } from 'nestjs-zod'
import { PatientsService } from './patients.service'

class PatientListQuery extends createZodDto(patientListQuerySchema) {}
class PatientParams extends createZodDto(patientParamsSchema) {}

@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Get()
  findAll(@Query() query: PatientListQuery): PatientList {
    return this.patientsService.findAll(query)
  }

  @Get(':id')
  findOne(@Param() { id }: PatientParams): PatientDetail {
    return this.patientsService.findOne(id)
  }
}
