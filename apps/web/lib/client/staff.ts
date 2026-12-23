import type {
  ActivationBody,
  ActivationInfo,
  StaffApprovalList,
  StaffInviteBody,
  StaffInviteResult,
  StaffList,
  StaffRequestResult,
} from '@liver-care/contracts'
import { bff } from './fetch'

/** M2-L14 (FR-1004, FR-901) through the BFF. */
export const inviteStaff = (body: StaffInviteBody) => bff<StaffInviteResult>('/api/v1/staff/invites', { body })
export const staffApprovals = () => bff<StaffApprovalList>('/api/v1/staff/approvals')
export const decideApproval = (id: string, approve: boolean) =>
  bff<void>(`/api/v1/staff/approvals/${encodeURIComponent(id)}/${approve ? 'approve' : 'reject'}`, {
    method: 'POST',
    body: {},
  })
const activation = (token: string) => `/api/activation/${encodeURIComponent(token)}`
export const activationInfo = (token: string) => bff<ActivationInfo>(activation(token), { session: false })
export const activateAccount = (token: string, body: ActivationBody) =>
  bff<void>(activation(token), { body, session: false })

/** M2-L15a: staff accounts and the requests that wait for the head. */
export const staffList = () => bff<StaffList>('/api/v1/staff')
export const requestTeams = (staffId: string, teamIds: string[]) =>
  bff<StaffRequestResult>(`/api/v1/staff/${encodeURIComponent(staffId)}/teams`, { body: { teamIds } })
export const requestMfaReset = (staffId: string) =>
  bff<StaffRequestResult>(`/api/v1/staff/${encodeURIComponent(staffId)}/mfa-reset`, { method: 'POST', body: {} })
