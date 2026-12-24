// Facade: the only file other modules may import (ADR-017). Everything else in this folder is internal.

export { patientCards, patientCodes, patientTeamId } from './codes'
export { patientContacts } from './contacts'
export { type DirectoryEntry, patientDirectory } from './directory'
export { PatientsModule } from './patients.module'
