import {
  type OtpSent,
  otpSendBodySchema,
  otpSentSchema,
  otpVerifyBodySchema,
  type PatientSignIn,
  patientSignInSchema,
} from '@liver-care/contracts'
import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { Public } from '../../common/public.decorator'
import { OtpService } from './otp'

class OtpSendBody extends createZodDto(otpSendBodySchema) {}
class OtpVerifyBody extends createZodDto(otpVerifyBodySchema) {}

/** Caregiver sign-in by SMS code (FR-1005, M2-L8b); the session itself is M2-L8a's. */
@Controller('auth/patient')
export class PatientAuthController {
  constructor(private readonly otp: OtpService) {}

  @Public()
  @Post('otp')
  @HttpCode(200)
  @ZodSerializerDto(otpSentSchema)
  send(@Body() { phone }: OtpSendBody): Promise<OtpSent> {
    return this.otp.send(phone)
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(200)
  @ZodSerializerDto(patientSignInSchema)
  verify(@Body() { phone, code }: OtpVerifyBody): Promise<PatientSignIn> {
    return this.otp.verify(phone, code)
  }
}
