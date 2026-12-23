import { Module } from '@nestjs/common'
import { PatientIntakeService } from './intake.service'
import { PatientsController } from './patients.controller'
import { PatientsService } from './patients.service'
import { ReportsController } from './reports.controller'
import { ReportsService } from './reports.service'

@Module({
  controllers: [PatientsController, ReportsController],
  providers: [PatientsService, PatientIntakeService, ReportsService],
})
export class PatientsModule {}
