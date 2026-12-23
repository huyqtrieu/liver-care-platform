import {
  type TeamCoverage,
  teamCoverageSchema,
  type UncoveredPatients,
  uncoveredPatientsSchema,
} from '@liver-care/contracts'
import { Controller, Get, Req } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { RequirePerm } from '../../common/require-perm.decorator'
import type { AuthedRequest } from '../identity'
import { ReportsService } from './reports.service'

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** GET /v1/reports/team-coverage (M2-L11, HZ-58): active clinical staff and patients per team, counts only. */
  @RequirePerm('report:view')
  @Get('team-coverage')
  @ZodSerializerDto(teamCoverageSchema)
  teamCoverage(): Promise<TeamCoverage> {
    return this.reports.teamCoverage()
  }

  /** GET /v1/reports/uncovered-patients (M2-L11, HZ-58): head only; admin has no `patient:assign` (FR-1006). */
  @RequirePerm('patient:assign')
  @Get('uncovered-patients')
  @ZodSerializerDto(uncoveredPatientsSchema)
  uncoveredPatients(@Req() req: AuthedRequest): Promise<UncoveredPatients> {
    return this.reports.uncoveredPatients(req.user)
  }
}
