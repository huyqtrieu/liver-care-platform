import type { RecordConsentBody } from '@liver-care/contracts'
import { can, type Me } from '@liver-care/core'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { ENV, type Env } from '../../platform/env'
import { consentsOf } from './links'
import { consents } from './schema'

/**
 * FR-1601, FR-1603, GAP-05 (M2-L17): consent is given per record by the person who decides for it — an `active`, `full`
 * link whose basis is not `authorised` (SRS 6.7 OWNER_ONLY). Staff never give it here, even with `consent:manage` in
 * their team (staff record a paper decision through their own flow, NFR-072).
 */
@Injectable()
export class ConsentsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** The caller decides for this record and has no care consent on it yet. */
  async needed(me: Me, patientId: string): Promise<boolean> {
    if (!can(me, 'consent:manage', { id: patientId, teamId: '' })) return false
    const care = (await consentsOf(this.db, me.id, patientId)).filter((c) => c.kind === 'care')
    return !care.at(-1)?.granted
  }

  async give(me: Me, patientId: string, body: RecordConsentBody): Promise<void> {
    if (me.kind !== 'patient') throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'Caregivers only' })
    const link = me.links.find((l) => l.patientId === patientId)
    if (!link) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Not found' })
    if (!can(me, 'consent:manage', { id: patientId, teamId: '' }))
      throw new ForbiddenException({ code: 'SCOPE_DENIED', message: 'This link does not decide consent' })
    if (body.noticeVersion !== this.env.CONSENT_NOTICE_VERSION)
      throw new HttpException(
        {
          code: 'VALIDATION_FAILED',
          message: 'Notice version is not the current one',
          details: [{ path: 'noticeVersion', code: 'outdated', message: 'Notice version is not the current one' }],
        },
        HttpStatus.BAD_REQUEST,
      )
    const row = (kind: 'care' | 'aiReading', granted: boolean) => ({
      patientId,
      kind,
      granted,
      noticeVersion: body.noticeVersion,
      byUserId: me.id,
      byBasis: link.basis,
      childAgreed: body.childAgreed ?? null,
      channel: 'app',
    })
    await this.db.transaction(async (tx) => {
      await tx.insert(consents).values([row('care', true), row('aiReading', body.aiReading)])
      await this.audit.record(tx, {
        actor: actorOf(me),
        category: 'edit',
        action: 'consent.give',
        outcome: 'ok',
        patientId,
        detail: { fields: ['care', 'aiReading'] },
      })
    })
  }
}
