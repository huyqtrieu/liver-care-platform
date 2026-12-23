import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ENV, type Env } from '../../platform/env'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { JwtStrategy } from './jwt.strategy'
import { MeController } from './me.controller'
import { MfaService } from './mfa'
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
  controllers: [AuthController, MeController],
  providers: [AuthService, MfaService, TokenService, JwtStrategy],
  exports: [AuthService, TokenService],
})
export class IdentityModule {}
