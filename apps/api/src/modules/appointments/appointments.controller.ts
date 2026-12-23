import {
  type AppointmentDetail,
  type AppointmentList,
  type AppointmentResult,
  appointmentCreateBodySchema,
  appointmentDetailSchema,
  appointmentListQuerySchema,
  appointmentListSchema,
  appointmentParamsSchema,
  appointmentSchema,
  appointmentTransitionBodySchema,
  type PatientAppointmentList,
  patientAppointmentListSchema,
  patientParamsSchema,
  type VideoToken,
  videoTokenBodySchema,
  videoTokenSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, Header, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { Public } from '../../common/public.decorator'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { AppointmentsService } from './appointments.service'

class AppointmentListQuery extends createZodDto(appointmentListQuerySchema) {}
class AppointmentParams extends createZodDto(appointmentParamsSchema) {}
class PatientParams extends createZodDto(patientParamsSchema) {}
class AppointmentCreateBody extends createZodDto(appointmentCreateBodySchema) {}
class AppointmentTransitionBody extends createZodDto(appointmentTransitionBodySchema) {}
class VideoTokenBody extends createZodDto(videoTokenBodySchema) {}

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

  /** POST /v1/appointments (FR-601, SRS 4.1a): caregiver or staff (D-09); the state machine decides on the patient. */
  @RequirePerm('appointment:request', 'appointment:manage')
  @Post('appointments')
  @HttpCode(201)
  @ZodSerializerDto(appointmentSchema)
  create(@Body() body: AppointmentCreateBody, @Req() req: AuthedRequest): Promise<AppointmentResult> {
    return this.appointments.create(req.user, req.dbNow, body)
  }

  /** POST /v1/appointments/:id/status (FR-601, SRS 4.1a, D-08): confirm, complete or cancel with `version`. */
  @RequirePerm('appointment:request', 'appointment:manage')
  @Post('appointments/:id/status')
  @HttpCode(200)
  @ZodSerializerDto(appointmentSchema)
  transition(
    @Param() { id }: AppointmentParams,
    @Body() body: AppointmentTransitionBody,
    @Req() req: AuthedRequest,
  ): Promise<AppointmentResult> {
    return this.appointments.transition(req.user, req.dbNow, id, body)
  }

  /** POST /v1/appointments/:id/video-token (FR-1302, D-04, D-05): `video:join` on the patient, in the room window. */
  @RequirePerm('video:join')
  @Post('appointments/:id/video-token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodSerializerDto(videoTokenSchema)
  videoToken(
    @Param() { id }: AppointmentParams,
    @Body() { deviceId }: VideoTokenBody,
    @Req() req: AuthedRequest,
  ): Promise<VideoToken> {
    return this.appointments.videoToken(req.user, req.dbNow, id, deviceId)
  }

  /**
   * POST /v1/video/livekit-webhook (FR-1302, D-36): called by LiveKit, no access token; LiveKit's signature is checked
   * instead (`WebhookReceiver`) — SRS deviation FR-1006 (C-20). Body is the raw Buffer (app.setup.ts).
   */
  @Public()
  @Post('video/livekit-webhook')
  @HttpCode(200)
  livekitWebhook(@Body() body: unknown, @Headers('authorization') authorization?: string): Promise<void> {
    return this.appointments.livekitWebhook(body, authorization)
  }
}
