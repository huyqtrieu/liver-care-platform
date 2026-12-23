import { applyStaffTeams } from './modules/access'
import { type ScanDeps, scanDocument } from './modules/labs'
import type { Consumer } from './platform/subscribe'

/** Event consumers run by the worker (ADR-017 §8), built from its dependencies. M2-L15a: team sets approved by the
 * head; M3.5b: virus scan of uploaded documents. */
export function consumers(deps: ScanDeps): Consumer[] {
  return [applyStaffTeams, scanDocument(deps)]
}
