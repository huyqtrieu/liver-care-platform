import {
  type AppointmentDetail,
  type AppointmentList,
  appointmentDetailSchema,
  appointmentListQuerySchema,
  appointmentListSchema,
  appointmentParamsSchema,
  type PatientAppointmentList,
  patientAppointmentListSchema,
  patientParamsSchema,
} from '@liver-care/contracts'
import { Controller, Get, Param, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { AppointmentsService } from './appointments.service'

class AppointmentListQuery extends createZodDto(appointmentListQuerySchema) {}
class AppointmentParams extends createZodDto(appointmentParamsSchema) {}
class PatientParams extends createZodDto(patientParamsSchema) {}

@Controller()
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  /** GET /v1/appointments (FR-602, D-12): staff with `appointment:manage`; caregivers and admin → 403. */
  @RequirePerm('appointment:manage')
  @Get('appointments')
  @ZodSerializerDto(appointmentListSchema)
  list(@Query() query: AppointmentListQuery, @Req() req: AuthedRequest): Promise<AppointmentList> {
    return this.appointments.list(req.user, req.dbNow, query)
  }

  /** GET /v1/appointments/:id (FR-602, FR-1302, D-12, D-38): `record:read` on the appointment's patient. */
  @RequirePerm('record:read')
  @Get('appointments/:id')
  @ZodSerializerDto(appointmentDetailSchema)
  findOne(@Param() { id }: AppointmentParams, @Req() req: AuthedRequest): Promise<AppointmentDetail> {
    return this.appointments.findOne(req.user, req.dbNow, id)
  }

  /** GET /v1/patients/:id/appointments (FR-601, D-12): `record:read`, linked caregivers included. */
  @RequirePerm('record:read')
  @Get('patients/:id/appointments')
  @ZodSerializerDto(patientAppointmentListSchema)
  listForPatient(
    @Param() { id }: PatientParams,
    @Query() query: AppointmentListQuery,
    @Req() req: AuthedRequest,
  ): Promise<PatientAppointmentList> {
    return this.appointments.listForPatient(req.user, req.dbNow, id, query)
  }
}
