import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { AuthGuard } from './common/auth.guard'
import { HttpExceptionFilter } from './common/http-exception.filter'
import { PermissionGuard } from './common/permission.guard'
import { IdentityModule } from './modules/identity'
import { PatientsModule } from './modules/patients'
import { PlatformModule } from './platform/platform.module'
import { ValidationPipe } from './platform/validation'

@Module({
  imports: [PlatformModule, IdentityModule, PatientsModule],
  controllers: [AppController],
  providers: [
    AppService,
    // Order matters: authenticate, then check the role permission (fail-closed).
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_PIPE, useClass: ValidationPipe },
  ],
})
export class AppModule {}
