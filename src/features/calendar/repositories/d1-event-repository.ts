import { and, asc, eq, lte, sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { calendarEvents } from "../../../infrastructure/database/schema/index.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  holds,
  recordChange,
} from "../../circles/repositories/record-change.ts"
import type { FamilyEventInput } from "../types/calendar.ts"
import type { EventRepository } from "./event-repository.ts"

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
          sql`coalesce(${calendarEvents.endsOn}, ${calendarEvents.day}) >= ${from}`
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

  async add(actor: MemberRef, input: FamilyEventInput, subject: string) {
    const { circleId, userId: actorId } = actor
    const { title, day, startsAt, endsOn, endsAt, place, label, notes } = input
    return recordChange(
      this.db,
      { circleId, actorId, action: "event_added", subject },
      holds(actor),
      (recorded) => [
        this.db.insert(calendarEvents).select(sql`
          select ${crypto.randomUUID()}, ${circleId}, ${title}, ${day},
            ${startsAt}, ${endsOn}, ${endsAt}, ${place}, ${label}, ${notes}, ${actorId}, ${Date.now()}
          where ${recorded}`),
      ]
    )
  }

  async update(
    actor: MemberRef,
    id: string,
    input: FamilyEventInput,
    subject: string
  ) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "event_updated", subject },
      canChange(actor, id),
      (recorded) => [
        this.db
          .update(calendarEvents)
          .set(input)
          .where(and(isEvent(circleId, id), recorded)),
      ]
    )
  }

  async remove(actor: MemberRef, id: string, subject: string) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "event_removed", subject },
      canChange(actor, id),
      (recorded) => [
        this.db
          .delete(calendarEvents)
          .where(and(isEvent(circleId, id), recorded)),
      ]
    )
  }
}

const isEvent = (circleId: string, id: string) =>
  and(eq(calendarEvents.circleId, circleId), eq(calendarEvents.id, id))

const canChange = (actor: MemberRef, id: string): SQL =>
  sql`${holds(actor)} and exists (
    select 1 from calendar_events v
    where v.id = ${id} and v.circle_id = ${actor.circleId}
  )`
