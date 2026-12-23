import {
  type AuthTokens,
  authTokensSchema,
  type MfaChallenge,
  mfaChallengeSchema,
  reauthBodySchema,
  refreshBodySchema,
  staffLoginBodySchema,
  staffMfaBodySchema,
} from '@liver-care/contracts'
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { Authenticated } from '../../common/authenticated.decorator'
import { Public } from '../../common/public.decorator'
import { Reauth } from '../../common/reauth.decorator'
import { AuthService } from './auth.service'
import type { AuthedRequest } from './jwt.strategy'
import { MfaService } from './mfa'
import { ReauthService } from './reauth'
import { TokenService } from './tokens'

class StaffLoginBody extends createZodDto(staffLoginBodySchema) {}
class StaffMfaBody extends createZodDto(staffMfaBodySchema) {}
class RefreshBody extends createZodDto(refreshBodySchema) {}
class ReauthBody extends createZodDto(reauthBodySchema) {}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mfaService: MfaService,
    private readonly tokenService: TokenService,
    private readonly reauthService: ReauthService,
  ) {}

  // FR-1006 public list: /health, /v1/auth/staff/login, /v1/auth/staff/mfa, /v1/auth/refresh.
  @Public()
  @Post('staff/login')
  @HttpCode(200)
  @ZodSerializerDto(mfaChallengeSchema)
  login(@Body() body: StaffLoginBody): Promise<MfaChallenge> {
    return this.authService.login(body)
  }

  @Public()
  @Post('staff/mfa')
  @HttpCode(200)
  @ZodSerializerDto(authTokensSchema)
  mfa(@Body() body: StaffMfaBody): Promise<AuthTokens> {
    return this.mfaService.verify(body)
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ZodSerializerDto(authTokensSchema)
  refresh(@Body() { refreshToken }: RefreshBody): Promise<AuthTokens> {
    return this.tokenService.refresh(refreshToken)
  }

  /** FR-1009 (M2-L3): password + TOTP on the session's own token, idle and access expiry waived for this route only. */
  @Reauth()
  @Post('reauth')
  @HttpCode(200)
  @ZodSerializerDto(authTokensSchema)
  reauth(@Body() body: ReauthBody, @Req() req: AuthedRequest): Promise<AuthTokens> {
    return this.reauthService.reauth(req.user, req.sessionId, body)
  }

  // Behind the guard like any route, idle check included (OQ-086: an idle session gets 401, the client clears tokens).
  @Authenticated()
  @Post('logout')
  @HttpCode(204)
  logout(@Req() req: AuthedRequest): Promise<void> {
    return this.tokenService.logout(req.user, req.sessionId)
  }
}
