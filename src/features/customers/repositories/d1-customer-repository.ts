import { and, count, desc, eq, max, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  businessCustomers,
  businessSales,
  taxProfiles,
} from "../../../infrastructure/database/schema/index.ts"
import type { Customer, CustomerFields } from "../types/customer.ts"
import type { CustomerRepository } from "./customer-repository.ts"

const isOwn = (ownerId: string, id: string) =>
  and(eq(businessCustomers.ownerId, ownerId), eq(businessCustomers.id, id))

export class D1CustomerRepository implements CustomerRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(ownerId: string, businessId: string) {
    return this.db
      .select({
        id: businessCustomers.id,
        name: businessCustomers.name,
        phone: businessCustomers.phone,
        line: businessCustomers.line,
        postcode: businessCustomers.postcode,
        city: businessCustomers.city,
        state: businessCustomers.state,
        note: businessCustomers.note,
        purchases: count(businessSales.id),
        spentSen: sql<number>`coalesce(sum(${businessSales.amountSen}), 0)`,
        lastSoldOn: max(businessSales.soldOn),
      })
      .from(businessCustomers)
      .leftJoin(
        businessSales,
        eq(businessSales.customerId, businessCustomers.id)
      )
      .where(
        and(
          eq(businessCustomers.ownerId, ownerId),
          eq(businessCustomers.businessId, businessId)
        )
      )
      .groupBy(businessCustomers.id)
      .orderBy(sql`${businessCustomers.name} collate nocase`)
  }

  async listPurchases(ownerId: string, id: string, limit: number) {
    return this.db
      .select({
        id: businessSales.id,
        soldOn: businessSales.soldOn,
        amountSen: businessSales.amountSen,
        note: businessSales.note,
      })
      .from(businessSales)
      .where(
        and(
          eq(businessSales.ownerId, ownerId),
          eq(businessSales.customerId, id)
        )
      )
      .orderBy(desc(businessSales.soldOn), desc(businessSales.createdAt))
      .limit(limit)
  }

  async add(
    ownerId: string,
    businessId: string,
    { id, name, phone, line, postcode, city, state, note }: Customer,
    limit: number
  ) {
    return saveOnce(
      this.db,
      {
        table: businessCustomers,
        id,
        isOwn: eq(businessCustomers.ownerId, ownerId),
      },
      async () => {
        // Counted by the insert itself, so two at once cannot pass the limit.
        const added = await this.db
          .insert(businessCustomers)
          .select(
            this.db
              .select({
                id: sql<string>`${id}`.as("id"),
                ownerId: taxProfiles.userId,
                businessId: sql<string>`${businessId}`.as("business_id"),
                name: sql<string>`${name}`.as("name"),
                phone: sql<string | null>`${phone}`.as("phone"),
                line: sql<string | null>`${line}`.as("line"),
                postcode: sql<string | null>`${postcode}`.as("postcode"),
                city: sql<string | null>`${city}`.as("city"),
                state: sql<string | null>`${state}`.as("state"),
                note: sql<string | null>`${note}`.as("note"),
                createdAt: sql<Date>`${Date.now()}`.as("created_at"),
              })
              .from(taxProfiles)
              .where(
                and(
                  eq(taxProfiles.id, businessId),
                  eq(taxProfiles.userId, ownerId),
                  eq(taxProfiles.idType, "BRN"),
                  sql`(select count(*) from business_customers c where c.business_id = ${businessId}) < ${limit}`
                )
              )
          )
          .returning({ id: businessCustomers.id })
        return added.length > 0
      },
      true
    )
  }

  async update(ownerId: string, id: string, fields: CustomerFields) {
    const rows = await this.db
      .update(businessCustomers)
      .set(fields)
      .where(isOwn(ownerId, id))
      .returning({ id: businessCustomers.id })
    return rows.length > 0
  }

  async remove(ownerId: string, id: string) {
    const [, rows] = await this.db.batch([
      this.db
        .update(businessSales)
        .set({ customerId: null })
        .where(
          and(
            eq(businessSales.ownerId, ownerId),
            eq(businessSales.customerId, id)
          )
        ),
      this.db
        .delete(businessCustomers)
        .where(isOwn(ownerId, id))
        .returning({ id: businessCustomers.id }),
    ])
    return rows.length > 0
  }
}
