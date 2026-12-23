import { Module } from '@nestjs/common'
import { CareTeamsController } from './care-teams.controller'

@Module({ controllers: [CareTeamsController] })
export class AccessModule {}
