import { drizzle, type AnyD1Database } from "drizzle-orm/d1"

import * as schema from "./schema/index.ts"

export const createDatabase = (d1: AnyD1Database) =>
  drizzle(d1, { schema, casing: "snake_case" })

export type Database = ReturnType<typeof createDatabase>
