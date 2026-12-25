import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core'
import { ZodSerializerInterceptor } from 'nestjs-zod'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { AiGateGuard } from './common/ai-gate.guard'
import { AuthGuard } from './common/auth.guard'
import { HttpExceptionFilter } from './common/http-exception.filter'
import { PermissionGuard } from './common/permission.guard'
import { AccessModule } from './modules/access'
import { AlertsModule } from './modules/alerts'
import { AppointmentsModule } from './modules/appointments'
import { AuditModule } from './modules/audit'
import { IdentityModule } from './modules/identity'
import { LabsModule } from './modules/labs'
import { NotificationsModule } from './modules/notifications'
import { PatientsModule } from './modules/patients'
import { TriageModule } from './modules/triage'
import { AlertMonitor } from './ops/alert-monitor'
import { PlatformModule } from './platform/platform.module'
import { ValidationPipe } from './platform/validation'

@Module({
  imports: [
    PlatformModule,
    IdentityModule,
    PatientsModule,
    AuditModule,
    AccessModule,
    LabsModule,
    AppointmentsModule,
    AlertsModule,
    NotificationsModule,
    TriageModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    AlertMonitor,
    // Order matters: AI availability first (503 before 401, FR-407), authenticate, then the role permission (fail-closed).
    { provide: APP_GUARD, useClass: AiGateGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_PIPE, useClass: ValidationPipe },
    // Responses go through their contract schema (@ZodSerializerDto): unknown fields are stripped (FR-1403).
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
  ],
})
export class AppModule {}
