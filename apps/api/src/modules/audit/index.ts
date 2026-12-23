// Facade of the audit module (ADR-017 §3). Writers use platform/audit.record(tx); readers use GET /v1/audit-events.
export { AuditModule } from './audit.module'
