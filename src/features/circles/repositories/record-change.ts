import { sql, type SQL } from "drizzle-orm"
import type { BatchItem } from "drizzle-orm/batch"

import type { Database } from "../../../infrastructure/database/client.ts"
import { circleEvents } from "../../../infrastructure/database/schema/index.ts"
import type { CircleAction, CircleRole } from "../types/circle.ts"
import type { MemberRef } from "./circle-repository.ts"

type Change = {
  circleId: string
  actorId: string
  action: CircleAction
  subject: string
  fromRole?: CircleRole
  toRole?: CircleRole
}

/** Still in a circle that exists, with the role the service saw. */
export const holds = ({ circleId, userId, role }: MemberRef) => sql`exists (
  select 1 from circle_members m join circles c on c.id = m.circle_id
  where m.circle_id = ${circleId} and m.user_id = ${userId}
    and m.role = ${role} and c.deleted_at is null
)`

/** As `holds`, for every one of them. One parameter, however many there are. */
export const allHold = (actors: MemberRef[]) => sql`not exists (
  select 1 from json_each(${JSON.stringify(actors)}) a where not exists (
    select 1 from circle_members m join circles c on c.id = m.circle_id
    where m.circle_id = a.value->>'circleId' and m.user_id = a.value->>'userId'
      and m.role = a.value->>'role' and c.deleted_at is null
  )
)`

/** The whole family, or someone the circle listed and did not remove. */
export const isPersonOrAll = (
  circleId: string,
  id: string | null
) => sql`(${id} is null or exists (
  select 1 from persons p where p.id = ${id}
    and p.circle_id = ${circleId} and p.deleted_at is null
))`

/** Nobody, or a member who may do tasks: see `canDoTasks`. */
export const canBeGiven = (
  circleId: string,
  userId: string | null
) => sql`(${userId} is null or exists (
  select 1 from circle_members m where m.circle_id = ${circleId}
    and m.user_id = ${userId} and m.role <> 'viewer'
))`

/**
 * Records the change if `condition` holds, then applies it only if it was
 * recorded, all in one transaction. So nothing changes without a trace, and
 * the steps cannot invalidate each other's condition.
 */
export function recordChange(
  db: Database,
  change: Change,
  condition: SQL,
  apply: (recorded: SQL) => BatchItem<"sqlite">[]
) {
  return recordChanges(db, [change], condition, apply)
}

/** The same for one change in several circles: all of them, or none. False without any. */
export async function recordChanges(
  db: Database,
  changes: Change[],
  condition: SQL,
  apply: (recorded: SQL) => BatchItem<"sqlite">[]
) {
  if (!changes.length) {
    return false
  }
  const rows = changes.map((change) => ({ id: crypto.randomUUID(), ...change }))
  const recorded = sql`exists (select 1 from circle_events e where e.id = ${rows[0].id})`
  const [events] = await db.batch([
    db
      .insert(circleEvents)
      .select(
        sql`select r.value->>'id', r.value->>'circleId', r.value->>'actorId',
          r.value->>'action', r.value->>'subject', r.value->>'fromRole',
          r.value->>'toRole', ${Date.now()}
        from json_each(${JSON.stringify(rows)}) r where ${condition}`
      )
      .returning({ id: circleEvents.id }),
    ...apply(recorded),
  ])
  return events.length > 0
}
