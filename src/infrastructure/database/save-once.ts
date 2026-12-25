import { and, eq, type SQL } from "drizzle-orm"
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core"

import { AppError } from "../../shared/lib/app-error.ts"
import type { Database } from "./client.ts"

type New = {
  table: SQLiteTable & { id: SQLiteColumn }
  id: string
  /** Whose it must be, for a row already there to be the same one. */
  isOwn: SQL | undefined
}

/**
 * Answers with `saved` when a row of theirs with that id is already there: the
 * first request arrived, and only its answer was lost. Nothing is written twice.
 * Someone else's row with that id is an error, and not something saved.
 */
export async function saveOnce<T>(
  db: Database,
  { table, id, isOwn }: New,
  save: () => Promise<T>,
  saved: T
) {
  try {
    return await save()
  } catch (cause) {
    if (!isTakenId(cause)) {
      throw cause
    }
    const own = await db
      .select({ id: table.id })
      .from(table)
      .where(and(eq(table.id, id), isOwn))
    if (!own.length) {
      throw new AppError(
        "id.taken",
        "Ini tidak disimpan. Muat semula halaman dan cuba lagi."
      )
    }
    return saved
  }
}

function isTakenId(cause: unknown): boolean {
  return (
    cause instanceof Error &&
    // Drizzle's own message holds the values, so only what D1 said counts.
    ((!("query" in cause) &&
      /UNIQUE constraint failed: \w+\.id\b/.test(cause.message)) ||
      isTakenId(cause.cause))
  )
}
