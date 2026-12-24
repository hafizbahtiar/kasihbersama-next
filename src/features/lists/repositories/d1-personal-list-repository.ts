import { and, eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  personalLists,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { FamilyList, ListInput } from "../types/list.ts"
import { D1ListRepository } from "./d1-list-repository.ts"

/** The lists only `ownerId` sees: no circle, and no history. */
export class D1PersonalListRepository extends D1ListRepository {
  private readonly ownerId: string

  constructor(db: Database, ownerId: string) {
    super(db, {
      lists: sql`personal_lists`,
      items: sql`personal_list_items`,
      key: sql`owner_id`,
      id: ownerId,
      mayChange: sql`true`,
      createdBy: sql`owner_id`,
      doneBy: sql`null`,
      recordDoneBy: () => sql``,
    })
    this.ownerId = ownerId
  }

  async create(id: string, { type, title }: ListInput, limit: number) {
    const rows = await this.db
      .insert(personalLists)
      .select(
        sql`select ${id}, ${users.id}, ${type}, ${title}, ${Date.now()}
          from ${users} where ${users.id} = ${this.ownerId}
            and (select count(*) from personal_lists l
              where l.owner_id = ${this.ownerId}) < ${limit}`
      )
      .returning({ id: personalLists.id })
    return rows.length > 0
  }

  async rename({ id }: FamilyList, title: string) {
    const rows = await this.db
      .update(personalLists)
      .set({ title })
      .where(this.isOwn(id))
      .returning({ id: personalLists.id })
    return rows.length > 0
  }

  async remove({ id }: FamilyList) {
    const rows = await this.db
      .delete(personalLists)
      .where(this.isOwn(id))
      .returning({ id: personalLists.id })
    return rows.length > 0
  }

  private isOwn(id: string) {
    return and(
      eq(personalLists.ownerId, this.ownerId),
      eq(personalLists.id, id)
    )
  }
}
