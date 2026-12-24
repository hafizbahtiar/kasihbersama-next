import { sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import type {
  FamilyList,
  ItemInput,
  ListInput,
  ListType,
  NewItem,
} from "../types/list.ts"
import type { ListRepository } from "./list-repository.ts"

/** What differs between a circle's tables and a person's own. */
type Place = {
  lists: SQL
  items: SQL
  /** The column that says whose row it is, and its value. */
  key: SQL
  id: string
  /** Checked again by each change, as the service's check may be outdated. */
  mayChange: SQL
  createdBy: SQL
  /** The id of who ticked it. */
  doneBy: SQL
  /** Sets who ticked it, before `done_at` changes. */
  recordDoneBy: (isDone: boolean) => SQL
}

/** Everything about items, which is the same in both kinds of table. */
export abstract class D1ListRepository implements ListRepository {
  protected readonly db: Database
  private readonly place: Place

  constructor(db: Database, place: Place) {
    this.db = db
    this.place = place
  }

  abstract create(id: string, input: ListInput, limit: number): Promise<boolean>
  abstract rename(list: FamilyList, title: string): Promise<boolean>
  abstract remove(list: FamilyList): Promise<boolean>

  async list(): Promise<FamilyList[]> {
    const { lists, items, key, id, createdBy, doneBy } = this.place
    const [listRows, itemRows] = await Promise.all([
      this.db.all<{
        id: string
        type: ListType
        title: string
        createdBy: string | null
        createdAt: number
      }>(sql`
        select id, type, title, ${createdBy} as createdBy,
          created_at as createdAt
        from ${lists} where ${key} = ${id} order by created_at, rowid`),
      this.db.all<{
        id: string
        listId: string
        name: string
        quantity: number
        unit: string | null
        priceSen: number | null
        createdAt: number
        doneAt: number | null
        doneByName: string | null
        avatarId: string | null
      }>(sql`
        select i.id, i.list_id as listId, i.name, i.quantity, i.unit,
          i.price_sen as priceSen,
          i.created_at as createdAt, i.done_at as doneAt,
          u.display_name as doneByName, u.avatar_id as avatarId
        from ${items} i left join users u on u.id = ${doneBy}
        where i.${key} = ${id} order by i.created_at, i.rowid`),
    ])
    const byList = Map.groupBy(itemRows, ({ listId }) => listId)
    return listRows.map(({ createdAt, ...list }) => {
      const own = byList.get(list.id) ?? []
      return {
        ...list,
        changedAt: new Date(
          Math.max(
            createdAt,
            ...own.map((item) => Math.max(item.createdAt, item.doneAt ?? 0))
          )
        ),
        items: own.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          priceSen: item.priceSen,
          doneAt: item.doneAt === null ? null : new Date(item.doneAt),
          doneBy:
            item.doneByName === null
              ? null
              : { name: item.doneByName, avatarId: item.avatarId },
        })),
      }
    })
  }

  async addItems(listId: string, added: NewItem[], limit: number) {
    const { lists, items, key, id, mayChange } = this.place
    // Counted by the insert itself, so two at once cannot pass the limit.
    return this.changes(sql`
      insert into ${items} (id, ${key}, list_id, name, quantity, unit,
        price_sen, created_at)
      select a.value->>'id', ${id}, l.id, a.value->>'name',
        a.value->>'quantity', a.value->>'unit', a.value->>'priceSen',
        ${Date.now()}
      from json_each(${JSON.stringify(added)}) a join ${lists} l
      where l.id = ${listId} and l.${key} = ${id} and ${mayChange}
        and (select count(*) from ${items} i
          where i.${key} = ${id} and i.list_id = l.id) <= ${limit - added.length}
      order by a.key
      on conflict (id) do nothing
      returning id`)
  }

  async editItem(
    itemId: string,
    { name, quantity, unit, priceSen }: ItemInput
  ) {
    return this.changes(sql`
      update ${this.place.items} set name = ${name}, quantity = ${quantity},
        unit = ${unit}, price_sen = ${priceSen}
      where ${this.isItem(itemId)} returning id`)
  }

  async setItemDone(itemId: string, isDone: boolean) {
    const { items, recordDoneBy } = this.place
    return this.changes(sql`
      update ${items} set
        done_at = ${isDone ? sql`coalesce(done_at, ${Date.now()})` : null}
        ${recordDoneBy(isDone)}
      where ${this.isItem(itemId)} returning id`)
  }

  async removeItem(itemId: string) {
    return this.changes(sql`
      delete from ${this.place.items}
      where ${this.isItem(itemId)} returning id`)
  }

  async removeDoneItems(listId: string) {
    await this.changes(sql`
      delete from ${this.place.items}
      where ${this.isDoneIn(listId)} returning id`)
  }

  async resetItems(listId: string) {
    const { items, recordDoneBy } = this.place
    await this.changes(sql`
      update ${items} set done_at = null ${recordDoneBy(false)}
      where ${this.isDoneIn(listId)} returning id`)
  }

  private isItem(itemId: string) {
    const { key, id, mayChange } = this.place
    return sql`id = ${itemId} and ${key} = ${id} and ${mayChange}`
  }

  private isDoneIn(listId: string) {
    const { key, id, mayChange } = this.place
    return sql`${key} = ${id} and list_id = ${listId}
      and done_at is not null and ${mayChange}`
  }

  private async changes(statement: SQL) {
    return (await this.db.all(statement)).length > 0
  }
}
