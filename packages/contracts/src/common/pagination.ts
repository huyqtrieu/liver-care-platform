import { z } from 'zod'

/** Page-based pagination — the standard for this API. */
export const pageQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
export type PageQuery = z.input<typeof pageQuerySchema>

export const pageMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  totalItems: z.number().int().min(0),
  totalPages: z.number().int().min(0),
})
export type PageMeta = z.infer<typeof pageMetaSchema>

export const paginatedSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), pagination: pageMetaSchema })

/** Cursor pagination — additive option for large lists when needed later. */
export const cursorQuerySchema = z
  .object({
    cursor: z.string().max(128).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
export type CursorQuery = z.input<typeof cursorQuerySchema>

export const cursorPageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), nextCursor: z.string().nullable() })
