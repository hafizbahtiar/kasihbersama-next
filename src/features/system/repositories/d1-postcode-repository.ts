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

  async update(id: string, place: PostcodeInput) {
    const taken = await this.db
      .select({ id: postcodes.id })
      .from(postcodes)
      .where(
        and(
          eq(postcodes.postcode, place.postcode),
          sql`lower(${postcodes.city}) = lower(${place.city})`,
          eq(postcodes.state, place.state),
          sql`${postcodes.id} <> ${id}`
        )
      )
      .get()
    if (taken) {
      return "taken"
    }
    const saved = await this.db
      .update(postcodes)
      .set(place)
      .where(eq(postcodes.id, id))
      .returning({ id: postcodes.id })
    return saved.length ? "saved" : "missing"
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
