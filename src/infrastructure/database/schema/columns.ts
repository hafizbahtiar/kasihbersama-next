import { sql, type SQLWrapper } from "drizzle-orm"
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

/** As in `shared/lib/icon-names.ts`, which this folder may not import. */
export const ICON_NAMES = [
  "people",
  "house",
  "heart",
  "baby",
  "palm",
  "paw",
  "school",
  "book",
  "plane",
  "car",
  "star",
  "store",
  "food",
  "cake",
  "coffee",
  "clothes",
  "scissors",
  "flower",
  "palette",
  "camera",
  "laptop",
  "tools",
  "truck",
  "box",
] as const

export /** Also passes null, which a `notNull` column refuses by itself. */
const isOneOf = (column: SQLWrapper, values: readonly string[]) =>
  sql`${column} in (${sql.raw(values.map((value) => `'${value}'`).join(", "))})`
