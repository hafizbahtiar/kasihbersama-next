import type { NewSale, Sale, SaleFields } from "../types/sale.ts"

/** Every call names the owner, so nobody reaches someone else's. */
export interface SaleRepository {
  /** Those of `month` (`YYYY-MM`), of every business. */
  list(ownerId: string, month: string): Promise<Sale[]>
  /** The years something was sold, for each business. */
  listYears(ownerId: string): Promise<{ businessId: string; year: string }[]>
  add(ownerId: string, sale: NewSale): Promise<void>
  hasCustomer(
    ownerId: string,
    businessId: string,
    customerId: string
  ): Promise<boolean>
  /** Whose sale it is for, or undefined when they have no such one. */
  findBusinessId(ownerId: string, id: string): Promise<string | undefined>
  /** These answer false when they have no such one. */
  update(ownerId: string, id: string, fields: SaleFields): Promise<boolean>
  remove(ownerId: string, id: string): Promise<boolean>
}
