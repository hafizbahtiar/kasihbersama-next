import { integer, text } from "drizzle-orm/sqlite-core"

export const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())

/** Milliseconds since 1970 in the database, a Date in code. */
export const timestamp = () => integer({ mode: "timestamp_ms" })

export const createdAt = () =>
  timestamp()
    .notNull()
    .$defaultFn(() => new Date())
