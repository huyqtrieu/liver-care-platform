import { sql } from 'drizzle-orm'

/** Constant values as a SQL list for a CHECK constraint; never user input (raw SQL). */
export const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '))
