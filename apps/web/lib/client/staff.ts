import type {
  ActivationBody,
  ActivationInfo,
  StaffApprovalList,
  StaffApproveResult,
  StaffInviteBody,
  StaffInviteResult,
  StaffList,
  StaffRequestResult,
  StaffResendLinkResult,
} from '@liver-care/contracts'
import { bff } from './fetch'

/** M2-L14 (FR-1004, FR-901) through the BFF. */
export const inviteStaff = (body: StaffInviteBody) => bff<StaffInviteResult>('/api/v1/staff/invites', { body })
export const staffApprovals = () => bff<StaffApprovalList>('/api/v1/staff/approvals')
/** Approving answers whether the link went out (AF-06); rejecting answers nothing. */
export const decideApproval = (id: string, approve: boolean) =>
  bff<StaffApproveResult | undefined>(
    `/api/v1/staff/approvals/${encodeURIComponent(id)}/${approve ? 'approve' : 'reject'}`,
    {
      method: 'POST',
      body: {},
    },
  )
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
/** AF-06 (FR-1004): a new link in place of one sent before and not used; the old one stops working. */
export const resendLink = (staffId: string) =>
  bff<StaffResendLinkResult>(`/api/v1/staff/${encodeURIComponent(staffId)}/resend-link`, { method: 'POST', body: {} })

/** M2-L15b (FR-901, FR-1008) and the M2-L2 unlock: direct admin changes, each with its audit row. */
export const changeRole = (staffId: string, role: StaffList['data'][number]['role']) =>
  bff<void>(`/api/v1/staff/${encodeURIComponent(staffId)}/role`, { method: 'PATCH', body: { role } })
export const setStaffStatus = (staffId: string, status: 'active' | 'locked' | 'deactivated', reason: string) =>
  bff<void>(`/api/v1/staff/${encodeURIComponent(staffId)}/status`, { body: { status, reason } })
export const unlockStaff = (staffId: string, reason: string) =>
  bff<void>(`/api/v1/staff/${encodeURIComponent(staffId)}/unlock`, { body: { reason } })
