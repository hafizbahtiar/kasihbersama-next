import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  persons,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  holds,
  recordChange,
} from "../../circles/repositories/record-change.ts"
import type { Person } from "../types/person.ts"
import type { PersonInput, PersonRepository } from "./person-repository.ts"

export class D1PersonRepository implements PersonRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(circleId: string) {
    return this.db
      .select({
        id: persons.id,
        fullName: persons.fullName,
        linkedUserId: persons.linkedUserId,
        linkedName: users.displayName,
      })
      .from(persons)
      .leftJoin(users, eq(users.id, persons.linkedUserId))
      .where(and(eq(persons.circleId, circleId), isNull(persons.deletedAt)))
      .orderBy(asc(persons.createdAt))
  }

  async add(
    actor: MemberRef,
    { fullName, linkedUserId }: PersonInput,
    id = crypto.randomUUID() as string
  ) {
    const { circleId, userId: actorId } = actor
    return saveOnce(
      this.db,
      { table: persons, id, isOwn: eq(persons.circleId, circleId) },
      () =>
        recordChange(
          this.db,
          { circleId, actorId, action: "person_added", subject: fullName },
          sql`${holds(actor)} and ${this.isFree(circleId, linkedUserId, id)}`,
          (recorded) => [
            this.db.insert(persons).select(sql`
          select ${id}, ${circleId}, ${fullName}, ${linkedUserId},
            ${Date.now()}, null
          where ${recorded}`),
          ]
        ),
      true
    )
  }

  async update(
    actor: MemberRef,
    id: string,
    { fullName, linkedUserId }: PersonInput,
    subject: string
  ) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "person_updated", subject },
      sql`${holds(actor)} and ${this.exists(circleId, id)}
        and ${this.isFree(circleId, linkedUserId, id)}`,
      (recorded) => [
        this.db
          .update(persons)
          .set({ fullName, linkedUserId })
          .where(this.isRow(circleId, id, recorded)),
      ]
    )
  }

  async remove(actor: MemberRef, { id, fullName }: Person) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "person_removed", subject: fullName },
      sql`${holds(actor)} and ${this.exists(circleId, id)}`,
      (recorded) => [
        this.db
          .update(persons)
          // Unlinked, so that account can be linked to someone else.
          .set({ deletedAt: new Date(), linkedUserId: null })
          .where(this.isRow(circleId, id, recorded)),
      ]
    )
  }

  private isRow(circleId: string, id: string, recorded: SQL) {
    return and(eq(persons.circleId, circleId), eq(persons.id, id), recorded)
  }

  private exists(circleId: string, id: string) {
    return sql`exists (
      select 1 from persons p where p.id = ${id}
        and p.circle_id = ${circleId} and p.deleted_at is null
    )`
  }

  /** No account, or a member's that no other person here has. */
  private isFree(circleId: string, userId: string | null, personId: string) {
    return sql`(${userId} is null or (
      exists (
        select 1 from circle_members m
        where m.circle_id = ${circleId} and m.user_id = ${userId}
      ) and not exists (
        select 1 from persons p where p.circle_id = ${circleId}
          and p.linked_user_id = ${userId} and p.id <> ${personId}
      )
    ))`
  }
}
