import { Module } from '@nestjs/common'
import { PatientsController } from './patients.controller'
import { PatientsService } from './patients.service'
import { ReportsController } from './reports.controller'
import { ReportsService } from './reports.service'

@Module({
  controllers: [PatientsController, ReportsController],
  providers: [PatientsService, ReportsService],
})
export class PatientsModule {}
