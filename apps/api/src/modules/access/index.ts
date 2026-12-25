// Facade of the access module (ADR-017 §3): other modules use only these and the published view.

export { AccessModule } from './access.module'
export { applyStaffTeams } from './consumers'

export { activeCaregivers, caregiverLinks, consentsOf, hasValidConsent, linkRelations, linksOf } from './links'
export { type AccessPart, accessBasis, loadLinks, loadMe } from './me'
export { endOnCall, grantOnCall } from './on-call'
export { type ScopeSubject, scopeFilter } from './scope'
export { teamExists, teamMemberIds, teamRoster } from './teams'
