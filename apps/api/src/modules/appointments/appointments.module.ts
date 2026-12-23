import { Module } from '@nestjs/common'
import { AppointmentsController } from './appointments.controller'
import { AppointmentsService } from './appointments.service'
import { roomServiceProvider, VideoRooms } from './video-rooms'

@Module({
  controllers: [AppointmentsController],
  providers: [AppointmentsService, VideoRooms, roomServiceProvider],
  exports: [VideoRooms],
})
export class AppointmentsModule {}
