import { and, eq, or, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { users } from "../../../infrastructure/database/schema/index.ts"
import type { AvatarRepository } from "./avatar-repository.ts"

export class D1AvatarRepository implements AvatarRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async replace(userId: string, from: string | null, to: string | null) {
    const rows = await this.db
      .update(users)
      .set({ avatarId: to })
      .where(and(eq(users.id, userId), sql`${users.avatarId} is ${from}`))
      .returning({ id: users.id })
    return rows.length > 0
  }

  async canSee(viewerId: string, avatarId: string) {
    const row = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.avatarId, avatarId),
          or(
            eq(users.id, viewerId),
            sql`exists (
              select 1 from circle_members mine
              join circle_members theirs on theirs.circle_id = mine.circle_id
              join circles c on c.id = mine.circle_id
              where mine.user_id = ${viewerId}
                and theirs.user_id = ${users.id}
                and c.deleted_at is null
            )`
          )
        )
      )
      .get()
    return row !== undefined
  }
}
