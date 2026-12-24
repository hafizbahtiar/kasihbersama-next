import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  persons,
  shifts,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  canBeGiven,
  holds,
  isPersonOrAll,
  recordChange,
} from "../../circles/repositories/record-change.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Shift, ShiftInput } from "../types/shift.ts"
import type { ShiftChange, ShiftRepository } from "./shift-repository.ts"

export class D1ShiftRepository implements ShiftRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(circleId: string) {
    return this.db
      .select({
        id: shifts.id,
        title: shifts.title,
        personId: shifts.personId,
        personName: persons.fullName,
        weekday: shifts.weekday,
        startsAt: shifts.startsAt,
        endsAt: shifts.endsAt,
        assigneeId: shifts.assigneeId,
        assigneeName: users.displayName,
        createdBy: shifts.createdBy,
      })
      .from(shifts)
      .leftJoin(persons, eq(persons.id, shifts.personId))
      .leftJoin(users, eq(users.id, shifts.assigneeId))
      .where(and(eq(shifts.circleId, circleId), isNull(persons.deletedAt)))
      .orderBy(
        asc(shifts.weekday),
        asc(shifts.startsAt),
        asc(shifts.title),
        asc(shifts.createdAt)
      )
  }

  async add(actor: MemberRef, input: ShiftInput, subject: string) {
    const { circleId, userId: actorId } = actor
    const { title, personId, weekdays, startsAt, endsAt, assigneeId } = input
    return recordChange(
      this.db,
      { circleId, actorId, action: "shift_added", subject },
      sql`${holds(actor)} and ${isPersonOrAll(circleId, personId)}
        and ${canBeGiven(circleId, assigneeId)}`,
      (recorded) =>
        weekdays.map((weekday) =>
          this.db.insert(shifts).select(sql`
            select ${crypto.randomUUID()}, ${circleId}, ${title}, ${personId}, ${weekday},
              ${startsAt}, ${endsAt}, ${assigneeId}, ${actorId}, ${Date.now()}
            where ${recorded}`)
        )
    )
  }

  async update(
    actor: MemberRef,
    shift: Shift,
    change: ShiftChange,
    action: CircleAction,
    subject: string
  ) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action, subject },
      sql`${holds(actor)} and ${this.isUnchanged(circleId, shift)}
        and ${isPersonOrAll(
          circleId,
          change.personId === undefined ? shift.personId : change.personId
        )}
        and ${canBeGiven(circleId, change.assigneeId ?? null)}`,
      (recorded) => [
        this.db
          .update(shifts)
          .set(change)
          .where(this.isRow(circleId, shift.id, recorded)),
      ]
    )
  }

  async remove(actor: MemberRef, shift: Shift, subject: string) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "shift_removed", subject },
      sql`${holds(actor)} and ${this.isUnchanged(circleId, shift)}`,
      (recorded) => [
        this.db.delete(shifts).where(this.isRow(circleId, shift.id, recorded)),
      ]
    )
  }

  private isRow(circleId: string, id: string, recorded: SQL) {
    return and(eq(shifts.circleId, circleId), eq(shifts.id, id), recorded)
  }

  private isUnchanged(circleId: string, { id, assigneeId }: Shift) {
    return sql`exists (
      select 1 from shifts s where s.id = ${id} and s.circle_id = ${circleId}
        and s.assignee_id is ${assigneeId}
    )`
  }
}
