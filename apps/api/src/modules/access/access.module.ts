import { Module } from '@nestjs/common'
import { AccessGrantsController } from './access-grants.controller'
import { CareTeamsController } from './care-teams.controller'
import { GrantsService } from './grants.service'

@Module({ controllers: [CareTeamsController, AccessGrantsController], providers: [GrantsService] })
export class AccessModule {}
