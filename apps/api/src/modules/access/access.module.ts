import { Module } from '@nestjs/common'
import { AccessGrantsController } from './access-grants.controller'
import { CareTeamsController } from './care-teams.controller'
import { ConsentsService } from './consents.service'
import { GrantsService } from './grants.service'
import { MyRecordsController } from './my-records.controller'

@Module({
  controllers: [CareTeamsController, AccessGrantsController, MyRecordsController],
  providers: [GrantsService, ConsentsService],
})
export class AccessModule {}
