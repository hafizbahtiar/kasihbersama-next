import { and, gte, lt, sql } from "drizzle-orm"

import type { Database } from "./client.ts"
import { rateLimits } from "./schema/index.ts"

export class RateLimiter {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  /** Counts one use of `key`. False once it passes `limit` within the window. */
  async allow(key: string, limit: number, windowMs: number) {
    const now = Date.now()
    const [, [row]] = await this.db.batch([
      this.db.delete(rateLimits).where(lt(rateLimits.resetsAt, new Date(now))),
      this.db
        .insert(rateLimits)
        .values({ key, count: 1, resetsAt: new Date(now + windowMs) })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: { count: sql`${rateLimits.count} + 1` },
        })
        .returning({ count: rateLimits.count }),
    ])
    return row.count <= limit
  }

  /** Forgets every key that starts with `prefix`. */
  async clear(prefix: string) {
    await this.db
      .delete(rateLimits)
      .where(
        and(gte(rateLimits.key, prefix), lt(rateLimits.key, `${prefix}\uffff`))
      )
  }
}
