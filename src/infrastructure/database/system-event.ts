import { sql, type SQL } from "drizzle-orm"

import type { Database } from "./client.ts"
import { systemEvents, type SYSTEM_ACTIONS } from "./schema/index.ts"

type SystemEvent = {
  actorId: string
  action: (typeof SYSTEM_ACTIONS)[number]
  /** The account it was done to. */
  userId?: string
  /** What else it was done to, never with a name or email. */
  subject?: string
}

/**
 * What a super admin did, for the same batch as the change and before it.
 * `condition` is the change's own, so nothing is recorded that did not happen.
 */
export const recordSystemEvent = (
  db: Database,
  { actorId, action, userId, subject }: SystemEvent,
  condition: SQL
) =>
  db.insert(systemEvents).select(
    sql`select ${crypto.randomUUID()}, ${actorId}, ${action}, ${userId ?? null},
      ${subject ?? null}, ${Date.now()} where ${condition}`
  )
