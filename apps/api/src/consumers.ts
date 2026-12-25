import { applyStaffTeams } from './modules/access'
import { type ExtractDeps, extractDocument, type ScanDeps, scanDocument } from './modules/labs'
import { type NoticeDeps, type NotifyDeps, notifyAlerts, notifyOthers } from './modules/notifications'
import type { Consumer } from './platform/subscribe'

/** Event consumers run by the worker (ADR-017 §8), built from its dependencies. M2-L15a: team sets approved by the
 * head; M3.5b: virus scan of uploaded documents; M3.7: AI extraction after a clean scan or a re-read request; M5-L15:
 * who is told about a danger alert; M5-L16a: about the other events. */
export function consumers(deps: ScanDeps & ExtractDeps & NotifyDeps & NoticeDeps): Consumer[] {
  return [applyStaffTeams, scanDocument(deps), ...extractDocument(deps), ...notifyAlerts(deps), ...notifyOthers(deps)]
}
