import { and, asc, eq, lte, sql, type SQL } from "drizzle-orm"
import type { BatchItem } from "drizzle-orm/batch"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import { calendarEvents } from "../../../infrastructure/database/schema/index.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  allHold,
  recordChanges,
} from "../../circles/repositories/record-change.ts"
import type { FamilyEventInput } from "../types/calendar.ts"
import type { EventChange, EventRepository } from "./event-repository.ts"

const COLUMNS = {
  id: calendarEvents.id,
  title: calendarEvents.title,
  day: calendarEvents.day,
  startsAt: calendarEvents.startsAt,
  endsOn: calendarEvents.endsOn,
  endsAt: calendarEvents.endsAt,
  place: calendarEvents.place,
  label: calendarEvents.label,
  notes: calendarEvents.notes,
  repeat: calendarEvents.repeat,
  createdBy: calendarEvents.createdBy,
}

export class D1EventRepository implements EventRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(circleId: string, from: string, to: string) {
    return this.db
      .select(COLUMNS)
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.circleId, circleId),
          lte(calendarEvents.day, to),
          sql`(${calendarEvents.repeat} is not null or coalesce(${calendarEvents.endsOn}, ${calendarEvents.day}) >= ${from})`
        )
      )
      .orderBy(
        // Nulls sort first: the whole day before any time.
        asc(calendarEvents.day),
        asc(calendarEvents.startsAt),
        asc(calendarEvents.createdAt)
      )
  }

  async find(circleId: string, id: string) {
    return this.db
      .select(COLUMNS)
      .from(calendarEvents)
      .where(isEvent(circleId, id))
      .get()
  }

  async add(
    actors: MemberRef[],
    input: FamilyEventInput,
    subject: string,
    id = crypto.randomUUID() as string
  ) {
    const {
      title,
      day,
      startsAt,
      endsOn,
      endsAt,
      place,
      label,
      notes,
      repeat,
    } = input
    const rows = actors.map(({ circleId, userId }, at) => ({
      // They are saved together, so the first stands for all.
      id: at ? crypto.randomUUID() : id,
      circleId,
      userId,
    }))
    return saveOnce(
      this.db,
      {
        table: calendarEvents,
        id,
        isOwn: eq(calendarEvents.createdBy, actors[0]?.userId ?? ""),
      },
      () =>
        recordChanges(
          this.db,
          actors.map(({ circleId, userId: actorId }) => ({
            circleId,
            actorId,
            action: "event_added",
            subject,
          })),
          allHold(actors),
          (recorded) => [
            this.db.insert(calendarEvents).select(sql`
          select r.value->>'id', r.value->>'circleId', ${title}, ${day},
            ${startsAt}, ${endsOn}, ${endsAt}, ${place}, ${label}, ${notes}, ${repeat},
            r.value->>'userId', ${Date.now()}
          from json_each(${JSON.stringify(rows)}) r where ${recorded}`),
          ]
        ),
      true
    )
  }

  async update(changes: EventChange[], input: FamilyEventInput) {
    return this.change(changes, "event_updated", (isChanged) =>
      this.db.update(calendarEvents).set(input).where(isChanged)
    )
  }

  async remove(changes: EventChange[]) {
    return this.change(changes, "event_removed", (isChanged) =>
      this.db.delete(calendarEvents).where(isChanged)
    )
  }

  private change(
    changes: EventChange[],
    action: "event_updated" | "event_removed",
    apply: (isChanged: SQL) => BatchItem<"sqlite">
  ) {
    const refs = JSON.stringify(
      changes.map(({ actor, event }) => ({
        ...event,
        circleId: actor.circleId,
      }))
    )
    return recordChanges(
      this.db,
      changes.map(({ actor, subject }) => ({
        circleId: actor.circleId,
        actorId: actor.userId,
        action,
        subject,
      })),
      sql`${allHold(changes.map(({ actor }) => actor))} and not exists (
        select 1 from json_each(${refs}) r where not exists (
          select 1 from calendar_events v where v.id = r.value->>'id'
            and v.circle_id = r.value->>'circleId'
            and v.title = r.value->>'title' and v.day = r.value->>'day'
            and v.starts_at is r.value->>'startsAt'
            and v.ends_on is r.value->>'endsOn'
            and v.ends_at is r.value->>'endsAt'
            and v.place is r.value->>'place' and v.label is r.value->>'label'
            and v.notes is r.value->>'notes' and v.repeat is r.value->>'repeat'
        )
      )`,
      (recorded) => [
        // Each pair was checked by the condition above.
        apply(sql`${recorded}
          and ${calendarEvents.id} in (select value->>'id' from json_each(${refs}))
          and ${calendarEvents.circleId} in (select value->>'circleId' from json_each(${refs}))`),
      ]
    )
  }
}

const isEvent = (circleId: string, id: string) =>
  and(eq(calendarEvents.circleId, circleId), eq(calendarEvents.id, id))
