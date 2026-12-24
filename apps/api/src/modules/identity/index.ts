// Facade of the identity module (ADR-017 §3): other modules use only these.
export { AuthService, type ChallengeState } from './auth.service'
export { IdentityModule } from './identity.module'
export type { AuthedRequest } from './jwt.strategy'
export {
  accountNames,
  activeClinicalStaff,
  caregiverContact,
  type StaffAccount,
  staffAccounts,
  staffPhones,
} from './names'
export { dropPushToken, type PushDevice, purgePushTokens, pushTokensOf } from './push-tokens'
export { type AccessClaims, authRequired, TokenService } from './tokens'
