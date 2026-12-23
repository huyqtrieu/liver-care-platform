// Facade of the access module (ADR-017 §3): other modules use only these and the published view.
export { type AccessPart, loadMe } from './me'
export { type ScopeSubject, scopeFilter } from './scope'
