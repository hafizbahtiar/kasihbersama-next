import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1CircleListRepository } from "../repositories/d1-circle-list-repository"
import { D1PersonalListRepository } from "../repositories/d1-personal-list-repository"
import { ListService } from "./list-service"

/** The only file in this feature that names concrete classes. */
export function getListService() {
  const db = getDatabase()
  return new ListService({
    circles: new D1CircleRepository(db),
    ofCircle: (actor) => new D1CircleListRepository(db, actor),
    ofPerson: (ownerId) => new D1PersonalListRepository(db, ownerId),
    limiter: new RateLimiter(db),
  })
}
