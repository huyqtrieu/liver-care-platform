import type { AuditEventList, auditEventListQuerySchema } from '@liver-care/contracts'
import type { Me } from '@liver-care/core'
import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common'
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { AUDIT, type Audit } from '../../platform/audit'
import { DB, type Db } from '../../platform/db'
import { accountNames } from '../identity'
import { patientCodes } from '../patients'
import { auditEvents } from './schema'

type Query = z.output<typeof auditEventListQuerySchema>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

@Injectable()
export class AuditService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  /**
   * FR-904 (M2-L12): newest first, keyset on (at, id) so rows written meanwhile never shift a page. The cursor is the
   * last row's id; its exact `at` is read in SQL, so microsecond timestamps never skip or repeat a row.
   */
  async list(me: Me, { category, outcome, since, cursor, limit }: Query): Promise<AuditEventList> {
    if (cursor !== undefined && !UUID.test(cursor))
      throw new HttpException(
        {
          code: 'VALIDATION_FAILED',
          message: 'Invalid cursor',
          details: [{ path: 'cursor', code: 'invalid', message: 'Invalid cursor' }],
        },
        HttpStatus.BAD_REQUEST,
      )
    const rows = await this.db
      .select()
      .from(auditEvents)
      .where(
        and(
          category ? inArray(auditEvents.category, category) : undefined,
          outcome ? eq(auditEvents.outcome, outcome) : undefined,
          since ? gte(auditEvents.at, new Date(since)) : undefined,
          cursor
            ? sql`(${auditEvents.at}, ${auditEvents.id}) < (SELECT a.at, a.id FROM audit_events a WHERE a.id = ${cursor})`
            : undefined,
        ),
      )
      .orderBy(desc(auditEvents.at), desc(auditEvents.id))
      .limit(limit + 1)
    const page = rows.slice(0, limit)
    const actorIds = [...new Set(page.flatMap((r) => (r.actorId && !r.actorName ? [r.actorId] : [])))]
    const patientIds = [...new Set(page.flatMap((r) => (r.patientId ? [r.patientId] : [])))]
    const [names, codes] = await Promise.all([accountNames(this.db, actorIds), patientCodes(this.db, patientIds)])

    // Whoever reads the log leaves a trace too; follow-up pages are the same reading.
    if (!cursor)
      await this.audit.record(this.db, {
        actor: { kind: 'staff', id: me.id, name: me.name, role: me.role },
        category: 'admin',
        action: 'audit.view',
        outcome: 'ok',
        detail: { count: page.length },
      })

    return {
      data: page.map((r) => {
        const detail = r.detail as { fields?: string[]; count?: number } | null
        return {
          id: r.id,
          at: r.at.toISOString(),
          actor: {
            kind: r.actorKind as 'staff' | 'patientUser' | 'system',
            id: r.actorId,
            name: r.actorName ?? (r.actorId ? (names.get(r.actorId) ?? null) : null),
            role: r.actorRole,
          },
          category: r.category as AuditEventList['data'][number]['category'],
          action: r.action,
          outcome: r.outcome as 'ok' | 'denied',
          patientId: r.patientId,
          patientCode: r.patientId ? (codes.get(r.patientId) ?? null) : null,
          targetId: r.targetId,
          // Field names and counts only (NFR-012); anything else a future writer adds is dropped here.
          detail: detail ? { fields: detail.fields, count: detail.count } : null,
        }
      }),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
    }
  }
}
