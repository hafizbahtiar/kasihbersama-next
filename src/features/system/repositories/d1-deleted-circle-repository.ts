import { and, desc, eq, isNotNull } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  circleMembers,
  circles,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { DeletedCircle } from "../types/account.ts"
import type { DeletedCircleRepository } from "./deleted-circle-repository.ts"
import { runsPlatform } from "./runs-platform.ts"

export class D1DeletedCircleRepository implements DeletedCircleRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list() {
    return this.select()
  }

  async find(id: string) {
    const [circle] = await this.select(id)
    return circle
  }

  async erase(actorId: string, id: string) {
    // Every table of a circle cascades from it.
    const erased = await this.db
      .delete(circles)
      .where(
        and(
          eq(circles.id, id),
          isNotNull(circles.deletedAt),
          runsPlatform(actorId)
        )
      )
      .returning({ id: circles.id })
    return erased.length > 0
  }

  private select(id?: string): Promise<DeletedCircle[]> {
    return this.db
      .select({
        id: circles.id,
        name: circles.name,
        deletedAt: circles.deletedAt,
        ownerName: users.displayName,
        ownerEmail: users.email,
      })
      .from(circles)
      .leftJoin(
        circleMembers,
        and(
          eq(circleMembers.circleId, circles.id),
          eq(circleMembers.role, "owner")
        )
      )
      .leftJoin(users, eq(users.id, circleMembers.userId))
      .where(
        and(
          isNotNull(circles.deletedAt),
          id === undefined ? undefined : eq(circles.id, id)
        )
      )
      .orderBy(desc(circles.deletedAt))
      .then((rows) =>
        rows.map(({ deletedAt, ...row }) => ({ ...row, deletedAt: deletedAt! }))
      )
  }
}
