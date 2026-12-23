import { type MfaChallenge, staffLoginBodySchema } from '@liver-care/contracts'
import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import { createZodDto } from 'nestjs-zod'
import { Public } from '../../common/public.decorator'
import { AuthService } from './auth.service'

class StaffLoginBody extends createZodDto(staffLoginBodySchema) {}

@Controller('auth/staff')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // FR-1006 public list: /health, /v1/auth/staff/login, /v1/auth/staff/mfa, /v1/auth/refresh.
  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() body: StaffLoginBody): Promise<MfaChallenge> {
    return this.authService.login(body)
  }
}
