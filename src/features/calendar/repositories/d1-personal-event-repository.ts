import { and, asc, eq, lte, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import { personalEvents } from "../../../infrastructure/database/schema/index.ts"
import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"
import type { PersonalEventRepository } from "./personal-event-repository.ts"

const COLUMNS = {
  id: personalEvents.id,
  title: personalEvents.title,
  day: personalEvents.day,
  startsAt: personalEvents.startsAt,
  endsOn: personalEvents.endsOn,
  endsAt: personalEvents.endsAt,
  place: personalEvents.place,
  label: personalEvents.label,
  notes: personalEvents.notes,
  repeat: personalEvents.repeat,
  createdBy: personalEvents.ownerId,
}

export class D1PersonalEventRepository implements PersonalEventRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(ownerId: string, from: string, to: string) {
    return this.db
      .select(COLUMNS)
      .from(personalEvents)
      .where(
        and(
          eq(personalEvents.ownerId, ownerId),
          lte(personalEvents.day, to),
          sql`(${personalEvents.repeat} is not null or coalesce(${personalEvents.endsOn}, ${personalEvents.day}) >= ${from})`
        )
      )
      .orderBy(
        asc(personalEvents.day),
        asc(personalEvents.startsAt),
        asc(personalEvents.createdAt)
      )
  }

  async add(ownerId: string, input: FamilyEventInput, id: string) {
    await saveOnce(
      this.db,
      { table: personalEvents, id, isOwn: eq(personalEvents.ownerId, ownerId) },
      async () => {
        await this.db.insert(personalEvents).values({ id, ownerId, ...input })
      },
      undefined
    )
  }

  async find(ownerId: string, id: string) {
    return this.db
      .select(COLUMNS)
      .from(personalEvents)
      .where(isOwn(ownerId, id))
      .get()
  }

  async update(ownerId: string, event: FamilyEvent, input: FamilyEventInput) {
    const rows = await this.db
      .update(personalEvents)
      .set(input)
      .where(
        and(
          isOwn(ownerId, event.id),
          eq(personalEvents.title, event.title),
          eq(personalEvents.day, event.day),
          sql`${personalEvents.startsAt} is ${event.startsAt}`,
          sql`${personalEvents.endsOn} is ${event.endsOn}`,
          sql`${personalEvents.endsAt} is ${event.endsAt}`,
          sql`${personalEvents.place} is ${event.place}`,
          sql`${personalEvents.label} is ${event.label}`,
          sql`${personalEvents.notes} is ${event.notes}`,
          sql`${personalEvents.repeat} is ${event.repeat}`
        )
      )
      .returning({ id: personalEvents.id })
    return rows.length > 0
  }

  async remove(ownerId: string, id: string) {
    const rows = await this.db
      .delete(personalEvents)
      .where(isOwn(ownerId, id))
      .returning({ id: personalEvents.id })
    return rows.length > 0
  }
}

const isOwn = (ownerId: string, id: string) =>
  and(eq(personalEvents.ownerId, ownerId), eq(personalEvents.id, id))
