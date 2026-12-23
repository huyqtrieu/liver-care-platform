import type { GrantReview, GrantReviewList } from '@liver-care/contracts'
import { bff } from './fetch'

/** M2-L13 (FR-1007) through the BFF: break-glass grants for review. */
export function grantReviews({ pending, cursor }: { pending: boolean; cursor?: string }) {
  const p = new URLSearchParams({ limit: '50' })
  if (pending) p.set('pending', 'true')
  if (cursor) p.set('cursor', cursor)
  return bff<GrantReviewList>(`/api/v1/access-grants?${p}`)
}
export const reviewGrant = (id: string, note: string) =>
  bff<GrantReview>(`/api/v1/access-grants/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    body: note.trim() ? { note } : {},
  })
