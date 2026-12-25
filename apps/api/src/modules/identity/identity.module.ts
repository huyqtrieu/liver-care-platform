import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ENV, type Env } from '../../platform/env'
import { ActivationController } from './activation.controller'
import { ApprovalService } from './approvals'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { InviteService } from './invites'
import { JwtStrategy } from './jwt.strategy'
import { LockoutService } from './lockout'
import { MeController } from './me.controller'
import { MfaService } from './mfa'
import { OtpService } from './otp'
import { PatientAuthController } from './patient-auth.controller'
import { PushTokenService } from './push-tokens'
import { PushTokensController } from './push-tokens.controller'
import { ReauthService } from './reauth'
import { StaffAdminService } from './staff-admin'
import { StaffAdminController } from './staff-admin.controller'
import { TokenService } from './tokens'

@Module({
  imports: [
    PassportModule,
    // HS256 with JWT_ACCESS_SECRET; claims carry their own iat/exp from platform/clock (tokens.ts).
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({ secret: env.JWT_ACCESS_SECRET, signOptions: { algorithm: 'HS256' } }),
    }),
  ],
  controllers: [
    AuthController,
    MeController,
    StaffAdminController,
    PatientAuthController,
    ActivationController,
    PushTokensController,
  ],
  providers: [
    AuthService,
    MfaService,
    TokenService,
    JwtStrategy,
    LockoutService,
    ReauthService,
    OtpService,
    InviteService,
    ApprovalService,
    StaffAdminService,
    PushTokenService,
  ],
  exports: [AuthService, TokenService],
})
export class IdentityModule {}
