import { and, asc, eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  addresses,
  taxProfiles,
} from "../../../infrastructure/database/schema/index.ts"
import type {
  StoredTaxProfile,
  TaxProfileRepository,
} from "./tax-profile-repository.ts"

export class D1TaxProfileRepository implements TaxProfileRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(userId: string) {
    return this.db
      .select({
        id: taxProfiles.id,
        idType: taxProfiles.idType,
        name: taxProfiles.name,
        sealed: taxProfiles.sealed,
        sstNo: taxProfiles.sstNo,
        email: taxProfiles.email,
        phone: taxProfiles.phone,
        addressId: taxProfiles.addressId,
        checkedAt: taxProfiles.checkedAt,
        address: sql<string>`coalesce(${addresses.line} || ', ' || ${addresses.postcode} || ' ' || ${addresses.city} || ', ' || ${addresses.state}, '')`,
      })
      .from(taxProfiles)
      .leftJoin(
        addresses,
        and(
          eq(addresses.id, taxProfiles.addressId),
          eq(addresses.userId, userId)
        )
      )
      .where(eq(taxProfiles.userId, userId))
      .orderBy(asc(taxProfiles.createdAt))
  }

  async add(userId: string, profile: StoredTaxProfile, limit: number) {
    // Counted by the insert itself, so two at once cannot pass the limit.
    const isOwn = eq(taxProfiles.userId, userId)
    const row = { table: taxProfiles, id: profile.id, isOwn }
    return saveOnce(
      this.db,
      row,
      async () => {
        const added = await this.db.all(sql`
        insert into tax_profiles
          (id, user_id, id_type, name, sealed, sst_no, email, phone, address_id, created_at)
        select ${profile.id}, ${userId}, ${profile.idType}, ${profile.name}, ${profile.sealed},
          ${profile.sstNo}, ${profile.email}, ${profile.phone}, ${this.ownAddress(userId, profile)},
          ${Date.now()}
        where (select count(*) from tax_profiles where user_id = ${userId}) < ${limit}
        returning id`)
        return added.length > 0
      },
      true
    )
  }

  async update(userId: string, { id, ...profile }: StoredTaxProfile) {
    const rows = await this.db
      .update(taxProfiles)
      .set({ ...profile, addressId: this.ownAddress(userId, profile) })
      .where(and(eq(taxProfiles.userId, userId), eq(taxProfiles.id, id)))
      .returning({ id: taxProfiles.id })
    return rows.length > 0
  }

  async markChecked(userId: string, id: string, sealed: string) {
    const rows = await this.db
      .update(taxProfiles)
      .set({ checkedAt: new Date() })
      .where(
        and(
          eq(taxProfiles.userId, userId),
          eq(taxProfiles.id, id),
          eq(taxProfiles.sealed, sealed)
        )
      )
      .returning({ id: taxProfiles.id })
    return rows.length > 0
  }

  async remove(userId: string, id: string) {
    const rows = await this.db
      .delete(taxProfiles)
      .where(and(eq(taxProfiles.userId, userId), eq(taxProfiles.id, id)))
      .returning({ id: taxProfiles.id })
    return rows.length > 0
  }

  /** Null for someone else's, so nobody can read an address by its id. */
  private ownAddress(
    userId: string,
    { addressId }: Pick<StoredTaxProfile, "addressId">
  ) {
    return sql`(select a.id from addresses a where a.id = ${addressId} and a.user_id = ${userId})`
  }
}
