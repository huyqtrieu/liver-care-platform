// Facade of the access module (ADR-017 §3): other modules use only these and the published view.

export { AccessModule } from './access.module'
export { applyStaffTeams } from './consumers'

export { caregiverLinks, consentsOf, hasValidConsent, linkRelations, linksOf } from './links'
export { type AccessPart, loadLinks, loadMe } from './me'
export { type ScopeSubject, scopeFilter } from './scope'
export { teamExists, teamMemberIds, teamRoster } from './teams'
