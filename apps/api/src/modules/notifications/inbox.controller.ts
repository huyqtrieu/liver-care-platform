import {
  type NotificationDetail,
  type NotificationList,
  notificationDetailSchema,
  notificationListQuerySchema,
  notificationListSchema,
  notificationParamsSchema,
} from '@liver-care/contracts'
import { Controller, Get, HttpCode, Inject, Param, Post, Query, Req } from '@nestjs/common'
import { and, count, desc, eq, isNull, or, sql } from 'drizzle-orm'
import { createZodDto, ZodSerializerDto } from 'nestjs-zod'
import { assertCursor, notFound } from '../../common/errors'
import { RequirePerm } from '../../common/require-perm.decorator'
import { AUDIT, type Audit, actorOf } from '../../platform/audit'
import { clock } from '../../platform/clock'
import { DB, type Db } from '../../platform/db'
import { scopeFilter } from '../access'
import type { AuthedRequest } from '../identity'
import { patientCards } from '../patients'
import { notifications } from './schema'

class ListQuery extends createZodDto(notificationListQuerySchema) {}
class Params extends createZodDto(notificationParamsSchema) {}

const toItem = (n: typeof notifications.$inferSelect) => ({
  id: n.id,
  kind: n.kind as NotificationList['data'][number]['kind'],
  createdAt: n.createdAt.toISOString(),
  readAt: n.readAt?.toISOString() ?? null,
})

/** The notification list of a caregiver (M5-L16b, FR-1208, D-26). Staff have no list: theirs is `GET /alerts`. */
@Controller('me/notifications')
export class InboxController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(AUDIT) private readonly audit: Audit,
  ) {}

  @RequirePerm('record:read')
  @Get()
  @ZodSerializerDto(notificationListSchema)
  async list(@Req() { user }: AuthedRequest, @Query() { cursor, limit }: ListQuery): Promise<NotificationList> {
    assertCursor(cursor)
    // Of records still open to them: a notice that can no longer be opened would stay unread for ever.
    const mine = and(eq(notifications.userId, user.id), scopeFilter(user, clock.now(), notifications.patientId))
    const rows = await this.db
      .select()
      .from(notifications)
      .where(
        and(
          mine,
          cursor
            ? sql`(${notifications.createdAt}, ${notifications.id}) < (SELECT n.created_at, n.id FROM notifications n WHERE n.id = ${cursor} AND n.user_id = ${user.id})`
            : undefined,
        ),
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit + 1)
    const [{ unread }] = await this.db
      .select({ unread: count() })
      .from(notifications)
      .where(and(mine, isNull(notifications.readAt)))
    const page = rows.slice(0, limit)
    return { data: page.map(toItem), nextCursor: rows.length > limit ? page[page.length - 1].id : null, unread }
  }

  /** Whose record it is comes only here, and only while the link is active on this very request (HZ-51). */
  @RequirePerm('record:read')
  @Post(':id/open')
  @HttpCode(200)
  @ZodSerializerDto(notificationDetailSchema)
  async open(@Req() { user }: AuthedRequest, @Param() { id }: Params): Promise<NotificationDetail> {
    const now = clock.now()
    const [row] = await this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.id, id),
          or(eq(notifications.userId, user.id), eq(notifications.staffId, user.id)),
          scopeFilter(user, now, notifications.patientId),
        ),
      )
    const card = row && (await patientCards(this.db, [row.patientId])).get(row.patientId)
    const audit = { actor: actorOf(user), category: 'view', action: 'notification.open', targetId: id } as const
    if (!row || !card) {
      await this.audit.record(this.db, { ...audit, outcome: 'denied' })
      throw notFound()
    }
    const readAt = row.readAt ?? now
    await this.db.transaction(async (tx) => {
      await tx.update(notifications).set({ readAt }).where(eq(notifications.id, id))
      await this.audit.record(tx, { ...audit, outcome: 'ok', patientId: row.patientId })
    })
    const kind = row.kind as NotificationDetail['kind']
    return {
      ...toItem({ ...row, readAt }),
      kind,
      patientId: row.patientId,
      patientName: card.name,
      targetId: row.targetId,
    }
  }
}
