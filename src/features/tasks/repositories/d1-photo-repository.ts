import { and, eq, inArray, isNull } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  circleMembers,
  circles,
  personalTasks,
  tasks,
} from "../../../infrastructure/database/schema/index.ts"
import type { PhotoRepository } from "./photo-repository.ts"

export class D1PhotoRepository implements PhotoRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async used(photoIds: string[]) {
    const [shared, own] = await this.db.batch([
      this.db
        .select({ id: tasks.photoId })
        .from(tasks)
        .where(inArray(tasks.photoId, photoIds)),
      this.db
        .select({ id: personalTasks.photoId })
        .from(personalTasks)
        .where(inArray(personalTasks.photoId, photoIds)),
    ])
    return [...shared, ...own].map(({ id }) => id!)
  }

  async ownerFor(viewerId: string, photoId: string) {
    const [shared, own] = await this.db.batch([
      this.db
        .select({ circleId: tasks.circleId })
        .from(tasks)
        .innerJoin(circles, eq(circles.id, tasks.circleId))
        .innerJoin(circleMembers, eq(circleMembers.circleId, tasks.circleId))
        .where(
          and(
            eq(tasks.photoId, photoId),
            eq(circleMembers.userId, viewerId),
            isNull(circles.deletedAt)
          )
        ),
      this.db
        .select({ userId: personalTasks.ownerId })
        .from(personalTasks)
        .where(
          and(
            eq(personalTasks.photoId, photoId),
            eq(personalTasks.ownerId, viewerId)
          )
        ),
    ])
    return shared.at(0) ?? own.at(0)
  }
}
