import type { AddressInput, SavedAddress } from "../types/profile.ts"

/** Every call names the owner, so nobody reaches someone else's address. */
export interface AddressRepository {
  list(userId: string): Promise<SavedAddress[]>
  /** False when they have `limit` of them already. */
  add(
    userId: string,
    address: AddressInput,
    limit: number,
    id: string
  ): Promise<boolean>
  /** Both answer false when they have no such address. */
  update(userId: string, id: string, address: AddressInput): Promise<boolean>
  remove(userId: string, id: string): Promise<boolean>
}
