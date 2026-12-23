import {
  type AuthTokens,
  type MfaChallenge,
  refreshBodySchema,
  staffLoginBodySchema,
  staffMfaBodySchema,
} from '@liver-care/contracts'
import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import { createZodDto } from 'nestjs-zod'
import { Public } from '../../common/public.decorator'
import { AuthService } from './auth.service'
import { MfaService } from './mfa'
import { TokenService } from './tokens'

class StaffLoginBody extends createZodDto(staffLoginBodySchema) {}
class StaffMfaBody extends createZodDto(staffMfaBodySchema) {}
class RefreshBody extends createZodDto(refreshBodySchema) {}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mfaService: MfaService,
    private readonly tokenService: TokenService,
  ) {}

  // FR-1006 public list: /health, /v1/auth/staff/login, /v1/auth/staff/mfa, /v1/auth/refresh.
  @Public()
  @Post('staff/login')
  @HttpCode(200)
  login(@Body() body: StaffLoginBody): Promise<MfaChallenge> {
    return this.authService.login(body)
  }

  @Public()
  @Post('staff/mfa')
  @HttpCode(200)
  mfa(@Body() body: StaffMfaBody): Promise<AuthTokens> {
    return this.mfaService.verify(body)
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() { refreshToken }: RefreshBody): Promise<AuthTokens> {
    return this.tokenService.refresh(refreshToken)
  }
}
