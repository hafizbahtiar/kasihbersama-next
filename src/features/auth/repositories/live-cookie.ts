import { and, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm"

import {
  authenticators,
  sessions,
  sessionTokens,
  users,
} from "../../../infrastructure/database/schema/index.ts"

/** For queries that join these three tables: this cookie still counts. */
export function liveCookie(tokenHash: string) {
  const now = new Date()
  return and(
    eq(sessionTokens.tokenHash, tokenHash),
    eq(sessionTokens.kind, "cookie"),
    gt(sessionTokens.expiresAt, now),
    gt(sessions.expiresAt, now),
    eq(users.status, "active")
  )
}

/** Not a join: someone with two apps would come back twice. */
export const hasAuthenticator = sql<number>`exists (select 1 from ${authenticators} where ${authenticators.userId} = ${users.id})`

/**
 * This session is not signed in yet: it still owes a code. Super admins always
 * do, everyone else once they connect an app. Asked on every request and not
 * only at login, so it also covers sessions from before the person got that role
 * or connected the app. A super admin without any app owes one again, or a code
 * given before the last app was removed would count for ever.
 */
export const owesSecondStep = or(
  and(
    isNull(sessions.secondStepAt),
    or(isNotNull(users.platformRole), hasAuthenticator)
  ),
  and(isNotNull(users.platformRole), sql`not ${hasAuthenticator}`)
)!
