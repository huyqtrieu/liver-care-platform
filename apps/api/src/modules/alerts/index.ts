// Facade: the only file other modules may import (ADR-017). Everything else in this folder is internal.

export { AlertsModule } from './alerts.module'
export { alertRecipients, alertTeam, isAlertOpen, type OpenAlert, openAlerts, recordSend } from './notices'
export { raiseAlert, resolveAlert } from './raise'
export {
  type AlertOfReport,
  alertClock,
  alertDetail,
  alertSummary,
  alertsOfReports,
  currentPolicy,
  hasOpenAlert,
} from './read'
export { sweepAlerts } from './sweep'
