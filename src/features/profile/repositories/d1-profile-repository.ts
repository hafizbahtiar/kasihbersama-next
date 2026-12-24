import { eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  profiles,
  profileShares,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { Profile, ShareableField } from "../types/profile.ts"
import type { ProfileRepository } from "./profile-repository.ts"

export class D1ProfileRepository implements ProfileRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async find(userId: string) {
    const row = await this.db
      .select({ phone: profiles.phone, birthDate: profiles.birthDate })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .get()
    return row ?? { phone: null, birthDate: null }
  }

  async save(userId: string, { displayName, phone, birthDate }: Profile) {
    await this.db.batch([
      this.db.update(users).set({ displayName }).where(eq(users.id, userId)),
      this.db
        .insert(profiles)
        .values({ userId, phone, birthDate })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: { phone, birthDate },
        }),
    ])
  }

  async listShares(userId: string) {
    return this.db
      .select({
        circleId: profileShares.circleId,
        phone: profileShares.phone,
        birthDate: profileShares.birthDate,
      })
      .from(profileShares)
      .where(eq(profileShares.userId, userId))
  }

  async share(
    userId: string,
    circleId: string,
    field: ShareableField,
    isShared: boolean
  ) {
    await this.db
      .insert(profileShares)
      .values({ userId, circleId, [field]: isShared })
      .onConflictDoUpdate({
        target: [profileShares.circleId, profileShares.userId],
        set: { [field]: isShared },
      })
  }

  async listShared(circleId: string) {
    const shown = (field: ShareableField) =>
      sql<
        string | null
      >`case when ${profileShares[field]} then ${profiles[field]} end`
    return this.db
      .select({
        userId: profileShares.userId,
        phone: shown("phone"),
        birthDate: shown("birthDate"),
      })
      .from(profileShares)
      .innerJoin(profiles, eq(profiles.userId, profileShares.userId))
      .where(eq(profileShares.circleId, circleId))
  }
}
