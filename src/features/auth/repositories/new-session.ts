import { and, eq, isNotNull, lt, type SQL, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  sessions,
  sessionTokens,
  users,
} from "../../../infrastructure/database/schema/index.ts"

/**
 * Starts a session for `userId` as long as `holds` is still true: what was
 * checked a moment ago may be gone. False when it no longer is.
 */
export async function insertSession(
  db: Database,
  session: { tokenHash: string; userId: string; expiresAt: Date },
  holds: SQL
) {
  const { tokenHash, userId, expiresAt } = session
  const now = new Date()
  const id = crypto.randomUUID()
  const [, , created] = await db.batch([
    db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, now))),
    db.insert(sessions).select(
      db
        .select({
          id: sql<string>`${id}`.as("id"),
          userId: users.id,
          client: sql<"web">`'web'`.as("client"),
          secondStepAt: sql<Date | null>`null`.as("second_step_at"),
          expiresAt: sql<Date>`${expiresAt.getTime()}`.as("expires_at"),
          createdAt: sql<Date>`${now.getTime()}`.as("created_at"),
        })
        .from(users)
        .where(
          and(
            eq(users.id, userId),
            eq(users.status, "active"),
            isNotNull(users.emailVerifiedAt),
            holds
          )
        )
    ),
    // Finds no session, and inserts nothing, when `holds` was false.
    db
      .insert(sessionTokens)
      .select(
        db
          .select({
            tokenHash: sql<string>`${tokenHash}`.as("token_hash"),
            sessionId: sessions.id,
            kind: sql<"cookie">`'cookie'`.as("kind"),
            expiresAt: sessions.expiresAt,
            usedAt: sql<Date | null>`null`.as("used_at"),
          })
          .from(sessions)
          .where(eq(sessions.id, id))
      )
      .returning({ sessionId: sessionTokens.sessionId }),
  ])
  return created.length > 0
}
