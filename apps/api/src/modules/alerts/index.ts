// Facade: the only file other modules may import (ADR-017). Everything else in this folder is internal.

export { AlertsModule } from './alerts.module'
export { raiseAlert, resolveAlert } from './raise'
export { type AlertOfReport, alertDetail, alertSummary, alertsOfReports, hasOpenAlert } from './read'
export { sweepAlerts } from './sweep'
