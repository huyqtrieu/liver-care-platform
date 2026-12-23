import {
  completeUploadBodySchema,
  type DocumentList,
  type DocumentView,
  documentListQuerySchema,
  documentListSchema,
  documentParamsSchema,
  documentViewSchema,
  type MedicalDocument,
  medicalDocumentSchema,
  patientDocumentsParamsSchema,
  type UploadUrlResponse,
  uploadUrlBodySchema,
  uploadUrlResponseSchema,
} from '@liver-care/contracts'
import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { DocumentsService } from './documents.service'
import { UploadsService } from './uploads.service'

class UploadUrlBody extends createZodDto(uploadUrlBodySchema) {}
class CompleteUploadBody extends createZodDto(completeUploadBodySchema) {}
class DocumentParams extends createZodDto(documentParamsSchema) {}
class PatientDocumentsParams extends createZodDto(patientDocumentsParamsSchema) {}
class DocumentListQuery extends createZodDto(documentListQuerySchema) {}

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly uploads: UploadsService,
    private readonly documents: DocumentsService,
  ) {}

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

  /** GET /v1/documents/:id/view-url (FR-1104): presigned GET for 60 s, only once the file scanned clean. */
  @RequirePerm('record:read')
  @Get(':id/view-url')
  @ZodSerializerDto(documentViewSchema)
  viewUrl(@Param() { id }: DocumentParams, @Req() req: AuthedRequest): Promise<DocumentView> {
    return this.documents.viewUrl(req.user, req.dbNow, id)
  }

  /** POST /v1/documents/:id/rescan (FR-1103, SRS 4.1c): staff only (`document:approve`), `failed → pending`. */
  @RequirePerm('document:approve')
  @Post(':id/rescan')
  @HttpCode(202)
  @ZodSerializerDto(medicalDocumentSchema)
  rescan(@Param() { id }: DocumentParams, @Req() req: AuthedRequest): Promise<MedicalDocument> {
    return this.documents.rescan(req.user, req.dbNow, id)
  }
}

@Controller('patients/:id/documents')
export class PatientDocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  /** GET /v1/patients/:id/documents (FR-401, FR-1104): one page with `scanStatus` and `ai` of each document. */
  @RequirePerm('record:read')
  @Get()
  @ZodSerializerDto(documentListSchema)
  list(
    @Param() { id }: PatientDocumentsParams,
    @Query() query: DocumentListQuery,
    @Req() req: AuthedRequest,
  ): Promise<DocumentList> {
    return this.documents.list(req.user, req.dbNow, id, query)
  }
}
