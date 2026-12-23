import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { ENV, type Env } from '../../platform/env'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { MfaService } from './mfa'
import { TokenService } from './tokens'

@Module({
  imports: [
    // HS256 with JWT_ACCESS_SECRET; claims carry their own iat/exp from platform/clock (tokens.ts).
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({ secret: env.JWT_ACCESS_SECRET, signOptions: { algorithm: 'HS256' } }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, MfaService, TokenService],
  exports: [AuthService, TokenService],
})
export class IdentityModule {}
