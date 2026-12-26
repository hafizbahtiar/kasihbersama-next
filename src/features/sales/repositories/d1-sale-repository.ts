import { and, between, desc, eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  businessCustomers,
  businessSales,
} from "../../../infrastructure/database/schema/index.ts"
import type { NewSale, SaleFields } from "../types/sale.ts"
import type { SaleRepository } from "./sale-repository.ts"

const isOwn = (ownerId: string, id: string) =>
  and(eq(businessSales.ownerId, ownerId), eq(businessSales.id, id))

export class D1SaleRepository implements SaleRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(ownerId: string, month: string) {
    return this.db
      .select({
        id: businessSales.id,
        businessId: businessSales.businessId,
        soldOn: businessSales.soldOn,
        amountSen: businessSales.amountSen,
        note: businessSales.note,
        customerId: businessSales.customerId,
        customerName: businessCustomers.name,
      })
      .from(businessSales)
      .leftJoin(
        businessCustomers,
        eq(businessCustomers.id, businessSales.customerId)
      )
      .where(
        and(
          eq(businessSales.ownerId, ownerId),
          between(businessSales.soldOn, `${month}-01`, `${month}-31`)
        )
      )
      .orderBy(desc(businessSales.soldOn), desc(businessSales.createdAt))
  }

  async listYears(ownerId: string) {
    return this.db
      .selectDistinct({
        businessId: businessSales.businessId,
        year: sql<string>`substr(${businessSales.soldOn}, 1, 4)`,
      })
      .from(businessSales)
      .where(eq(businessSales.ownerId, ownerId))
  }

  async add(ownerId: string, sale: NewSale) {
    await saveOnce(
      this.db,
      {
        table: businessSales,
        id: sale.id,
        isOwn: eq(businessSales.ownerId, ownerId),
      },
      async () => {
        await this.db.insert(businessSales).values({ ...sale, ownerId })
      },
      undefined
    )
  }

  async hasCustomer(ownerId: string, businessId: string, customerId: string) {
    const rows = await this.db
      .select({ id: businessCustomers.id })
      .from(businessCustomers)
      .where(
        and(
          eq(businessCustomers.id, customerId),
          eq(businessCustomers.businessId, businessId),
          eq(businessCustomers.ownerId, ownerId)
        )
      )
    return rows.length > 0
  }

  async findBusinessId(ownerId: string, id: string) {
    const [sale] = await this.db
      .select({ businessId: businessSales.businessId })
      .from(businessSales)
      .where(isOwn(ownerId, id))
    return sale?.businessId
  }

  async update(ownerId: string, id: string, fields: SaleFields) {
    const rows = await this.db
      .update(businessSales)
      .set(fields)
      .where(isOwn(ownerId, id))
      .returning({ id: businessSales.id })
    return rows.length > 0
  }

  async remove(ownerId: string, id: string) {
    const rows = await this.db
      .delete(businessSales)
      .where(isOwn(ownerId, id))
      .returning({ id: businessSales.id })
    return rows.length > 0
  }
}
