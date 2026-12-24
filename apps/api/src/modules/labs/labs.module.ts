import { Module } from '@nestjs/common'
import { DocumentsController, PatientDocumentsController } from './documents.controller'
import { DocumentsService } from './documents.service'
import { LabResultsController, PatientLabResultsController } from './lab-results.controller'
import { LabResultsService } from './lab-results.service'
import { UploadsService } from './uploads.service'

@Module({
  controllers: [DocumentsController, PatientDocumentsController, PatientLabResultsController, LabResultsController],
  providers: [UploadsService, DocumentsService, LabResultsService],
})
export class LabsModule {}
