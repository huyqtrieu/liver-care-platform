import { Module } from '@nestjs/common'
import { DocumentsController } from './documents.controller'
import { UploadsService } from './uploads.service'

@Module({
  controllers: [DocumentsController],
  providers: [UploadsService],
})
export class LabsModule {}
