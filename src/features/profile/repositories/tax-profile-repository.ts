import type { IconName } from "../../../shared/lib/icon-names.ts"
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
  list(
    userId: string
  ): Promise<(StoredTaxProfile & { address: string; icon: IconName | null })[]>
  /** False when they have no such business. */
  changeBusiness(
    userId: string,
    id: string,
    change: { name: string } | { icon: IconName }
  ): Promise<boolean>
  /** False when they have `limit` of them, or `businessLimit` businesses, already. */
  add(
    userId: string,
    profile: StoredTaxProfile,
    limit: number,
    businessLimit: number
  ): Promise<boolean>
  /**
   * False when they have no such one, when money spent on it would be left
   * without its business, or when it would be one business too many.
   */
  update(
    userId: string,
    profile: StoredTaxProfile,
    businessLimit: number
  ): Promise<boolean>
  /** Only while `sealed` is still what was checked. */
  markChecked(userId: string, id: string, sealed: string): Promise<boolean>
  /** False when they have no such one, or money was spent on it. */
  remove(userId: string, id: string): Promise<boolean>
}
