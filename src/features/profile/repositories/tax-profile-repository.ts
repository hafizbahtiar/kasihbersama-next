import type { TaxIdType } from "../types/tax-profile.ts"

/** `sealed` holds the TIN and identity number, encrypted. */
export type StoredTaxProfile = {
  id: string
  idType: TaxIdType
  name: string
  sealed: string
  sstNo: string | null
  email: string | null
  phone: string | null
  addressId: string | null
  checkedAt: Date | null
}

/** Every call names the owner, so nobody reaches someone else's. */
export interface TaxProfileRepository {
  list(userId: string): Promise<(StoredTaxProfile & { address: string })[]>
  /** False when they have `limit` of them already. */
  add(
    userId: string,
    profile: StoredTaxProfile,
    limit: number
  ): Promise<boolean>
  /** These answer false when they have no such one. */
  update(userId: string, profile: StoredTaxProfile): Promise<boolean>
  /** Only while `sealed` is still what was checked. */
  markChecked(userId: string, id: string, sealed: string): Promise<boolean>
  remove(userId: string, id: string): Promise<boolean>
}
