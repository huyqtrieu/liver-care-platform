import { applyStaffTeams } from './modules/access'
import type { Consumer } from './platform/subscribe'

/** Event consumers run by the worker (ADR-017 §8). M2-L15a: team sets approved by the head. */
export const CONSUMERS: Consumer[] = [applyStaffTeams]
