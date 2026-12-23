import { Module } from '@nestjs/common'
import { AccessGrantsController } from './access-grants.controller'
import { CareTeamsController } from './care-teams.controller'
import { GrantsService } from './grants.service'
import { MyRecordsController } from './my-records.controller'

@Module({ controllers: [CareTeamsController, AccessGrantsController, MyRecordsController], providers: [GrantsService] })
export class AccessModule {}
