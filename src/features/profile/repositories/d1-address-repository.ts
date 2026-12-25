import { and, asc, eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  addresses,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { AddressInput } from "../types/profile.ts"
import type { AddressRepository } from "./address-repository.ts"

export class D1AddressRepository implements AddressRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(userId: string) {
    return this.db
      .select({
        id: addresses.id,
        label: addresses.label,
        line: addresses.line,
        postcode: addresses.postcode,
        city: addresses.city,
        state: addresses.state,
      })
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(asc(addresses.createdAt))
  }

  async add(userId: string, address: AddressInput, limit: number, id: string) {
    // Counted by the insert itself, so two at once cannot pass the limit.
    const isOwn = eq(addresses.userId, userId)
    return saveOnce(
      this.db,
      { table: addresses, id, isOwn },
      async () => {
        const added = await this.db
          .insert(addresses)
          .select(
            this.db
              .select({
                id: sql<string>`${id}`.as("id"),
                userId: users.id,
                label: sql<string>`${address.label}`.as("label"),
                line: sql<string>`${address.line}`.as("line"),
                postcode: sql<string>`${address.postcode}`.as("postcode"),
                city: sql<string>`${address.city}`.as("city"),
                state: sql<string>`${address.state}`.as("state"),
                createdAt: sql<Date>`${Date.now()}`.as("created_at"),
              })
              .from(users)
              .where(
                and(
                  eq(users.id, userId),
                  sql`(select count(*) from addresses a where a.user_id = ${userId}) < ${limit}`
                )
              )
          )
          .returning({ id: addresses.id })
        return added.length > 0
      },
      true
    )
  }

  async update(userId: string, id: string, address: AddressInput) {
    const rows = await this.db
      .update(addresses)
      .set(address)
      .where(this.isOwn(userId, id))
      .returning({ id: addresses.id })
    return rows.length > 0
  }

  async remove(userId: string, id: string) {
    const rows = await this.db
      .delete(addresses)
      .where(this.isOwn(userId, id))
      .returning({ id: addresses.id })
    return rows.length > 0
  }

  private isOwn(userId: string, id: string) {
    return and(eq(addresses.userId, userId), eq(addresses.id, id))
  }
}
