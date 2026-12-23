import { Module } from '@nestjs/common'
import { DocumentsController, PatientDocumentsController } from './documents.controller'
import { DocumentsService } from './documents.service'
import { UploadsService } from './uploads.service'

@Module({
  controllers: [DocumentsController, PatientDocumentsController],
  providers: [UploadsService, DocumentsService],
})
export class LabsModule {}
