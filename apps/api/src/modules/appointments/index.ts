// Facade: the only file other modules may import (ADR-017). Everything else in this folder is internal.

export { AppointmentsModule } from './appointments.module'
// D-33: `closeRoom(appointmentId)` and `removeParticipant(patientId, accountId)` for the HZ-51 task (OQ-093).
export { VideoRooms } from './video-rooms'
