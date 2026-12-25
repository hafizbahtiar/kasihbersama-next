import { and, asc, eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { postcodes } from "../../../infrastructure/database/schema/index.ts"
import type { PostcodeInput } from "../types/system.ts"
import type { PostcodeRepository } from "./postcode-repository.ts"

export class D1PostcodeRepository implements PostcodeRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list() {
    return this.db
      .select({
        id: postcodes.id,
        postcode: postcodes.postcode,
        city: postcodes.city,
        state: postcodes.state,
        isActive: postcodes.isActive,
      })
      .from(postcodes)
      .orderBy(asc(postcodes.postcode), asc(postcodes.city))
  }

  async findPlaces(postcode: string) {
    return this.db
      .select({ city: postcodes.city, state: postcodes.state })
      .from(postcodes)
      .where(
        and(eq(postcodes.postcode, postcode), eq(postcodes.isActive, true))
      )
      .orderBy(asc(postcodes.city))
  }

  async add(place: PostcodeInput) {
    const added = await this.db
      .insert(postcodes)
      .values(place)
      .onConflictDoNothing()
      .returning({ id: postcodes.id })
    return added.length > 0
  }

  async update(id: string, { postcode, city, state }: PostcodeInput) {
    // The unique index refuses a place that is taken, also for two at once.
    const saved = await this.db.all(sql`
      update or ignore ${postcodes}
      set postcode = ${postcode}, city = ${city}, state = ${state}
      where id = ${id} returning id`)
    if (saved.length) {
      return "saved"
    }
    const existing = await this.db
      .select({ id: postcodes.id })
      .from(postcodes)
      .where(eq(postcodes.id, id))
    return existing.length ? "taken" : "missing"
  }

  async setActive(id: string, isActive: boolean) {
    const saved = await this.db
      .update(postcodes)
      .set({ isActive })
      .where(eq(postcodes.id, id))
      .returning({ id: postcodes.id })
    return saved.length > 0
  }
}
