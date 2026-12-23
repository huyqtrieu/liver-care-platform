import {
  completeUploadBodySchema,
  documentParamsSchema,
  type MedicalDocument,
  medicalDocumentSchema,
  type UploadUrlResponse,
  uploadUrlBodySchema,
  uploadUrlResponseSchema,
} from '@liver-care/contracts'
import { Body, Controller, Headers, HttpCode, Param, Post, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { UploadsService } from './uploads.service'

class UploadUrlBody extends createZodDto(uploadUrlBodySchema) {}
class CompleteUploadBody extends createZodDto(completeUploadBodySchema) {}
class DocumentParams extends createZodDto(documentParamsSchema) {}

@Controller('documents')
export class DocumentsController {
  constructor(private readonly uploads: UploadsService) {}

  /** POST /v1/documents/upload-url (FR-1101, FR-1102 step 1): presigned POST; nothing is stored in the DB yet. */
  @RequirePerm('document:upload')
  @Post('upload-url')
  @HttpCode(201)
  @ZodSerializerDto(uploadUrlResponseSchema)
  uploadUrl(@Body() body: UploadUrlBody, @Req() req: AuthedRequest): Promise<UploadUrlResponse> {
    return this.uploads.uploadUrl(req.user, req.dbNow, body)
  }

  /** POST /v1/documents/:id/complete (FR-1102 step 3, NFR-032): creates the document from the server-bound key. */
  @RequirePerm('document:upload')
  @Post(':id/complete')
  @HttpCode(201)
  @ZodSerializerDto(medicalDocumentSchema)
  complete(
    @Param() { id }: DocumentParams,
    @Headers('idempotency-key') key: string | undefined,
    @Body() _body: CompleteUploadBody,
    @Req() req: AuthedRequest,
  ): Promise<MedicalDocument> {
    return this.uploads.complete(req.user, req.dbNow, id, key)
  }
}
