import { Module } from '@nestjs/common'
import { AlertDetailController } from './alert-detail.controller'
import { AlertDetailService } from './alert-detail.service'
import { ReportsController } from './reports.controller'
import { ReportsService } from './reports.service'

@Module({
  controllers: [ReportsController, AlertDetailController],
  providers: [ReportsService, AlertDetailService],
})
export class TriageModule {}
