import { Module } from '@nestjs/common'
import { AppointmentsController } from './appointments.controller'
import { AppointmentsService } from './appointments.service'
import { VideoRooms } from './video-rooms'

@Module({
  controllers: [AppointmentsController],
  providers: [AppointmentsService, VideoRooms],
  exports: [VideoRooms],
})
export class AppointmentsModule {}
