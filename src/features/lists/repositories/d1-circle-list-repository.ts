import { and, eq, sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { lists } from "../../../infrastructure/database/schema/index.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  holds,
  recordChange,
} from "../../circles/repositories/record-change.ts"
import type { FamilyList, ListInput } from "../types/list.ts"
import { D1ListRepository } from "./d1-list-repository.ts"

/**
 * A circle's lists, as `actor` changes them. The lists go into its history, but
 * not their items: every tick there would bury the rest.
 */
export class D1CircleListRepository extends D1ListRepository {
  private readonly actor: MemberRef

  constructor(db: Database, actor: MemberRef) {
    super(db, {
      lists: sql`lists`,
      items: sql`list_items`,
      key: sql`circle_id`,
      id: actor.circleId,
      mayChange: holds(actor),
      createdBy: sql`created_by`,
      doneBy: sql`i.done_by`,
      recordDoneBy: (isDone) =>
        isDone
          ? sql`, done_by = iif(done_at is null, ${actor.userId}, done_by)`
          : sql`, done_by = null`,
    })
    this.actor = actor
  }

  async create(id: string, { type, title }: ListInput, limit: number) {
    const { circleId, userId } = this.actor
    return recordChange(
      this.db,
      { circleId, actorId: userId, action: "list_added", subject: title },
      sql`${holds(this.actor)}
        and (select count(*) from lists l where l.circle_id = ${circleId}) < ${limit}`,
      (recorded) => [
        this.db.insert(lists).select(sql`
          select ${id}, ${circleId}, ${type}, ${title}, ${Date.now()}, ${userId}
          where ${recorded}`),
      ]
    )
  }

  async rename(list: FamilyList, title: string) {
    const { circleId, userId } = this.actor
    return recordChange(
      this.db,
      {
        circleId,
        actorId: userId,
        action: "list_renamed",
        subject: `${list.title} kepada ${title}`,
      },
      this.isUnchanged(list),
      (recorded) => [
        this.db.update(lists).set({ title }).where(this.isRow(list, recorded)),
      ]
    )
  }

  async remove(list: FamilyList) {
    const { circleId, userId } = this.actor
    return recordChange(
      this.db,
      {
        circleId,
        actorId: userId,
        action: "list_removed",
        subject: list.title,
      },
      this.isUnchanged(list),
      (recorded) => [this.db.delete(lists).where(this.isRow(list, recorded))]
    )
  }

  private isRow({ id }: FamilyList, recorded: SQL) {
    return and(
      eq(lists.circleId, this.actor.circleId),
      eq(lists.id, id),
      recorded
    )
  }

  private isUnchanged({ id, title }: FamilyList) {
    return sql`${holds(this.actor)} and exists (
      select 1 from lists l where l.id = ${id}
        and l.circle_id = ${this.actor.circleId} and l.title = ${title}
    )`
  }
}
