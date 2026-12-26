import type {
  Customer,
  CustomerFields,
  ListedCustomer,
  Purchase,
} from "../types/customer.ts"

/** Every call names the owner, so nobody reaches someone else's. */
export interface CustomerRepository {
  list(ownerId: string, businessId: string): Promise<ListedCustomer[]>
  listPurchases(ownerId: string, id: string, limit: number): Promise<Purchase[]>
  /** False when `businessId` is not a business of theirs, or has `limit`. */
  add(
    ownerId: string,
    businessId: string,
    customer: Customer,
    limit: number
  ): Promise<boolean>
  /** These answer false when they have no such one. */
  update(ownerId: string, id: string, fields: CustomerFields): Promise<boolean>
  /** What they bought stays, without them. */
  remove(ownerId: string, id: string): Promise<boolean>
}
