import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1EventRepository } from "../repositories/d1-event-repository"
import { D1PersonalEventRepository } from "../repositories/d1-personal-event-repository"
import { EventService } from "./event-service"

/** The only file in this feature that names concrete classes. */
export function getEventService() {
  const db = getDatabase()
  return new EventService({
    repository: new D1EventRepository(db),
    personal: new D1PersonalEventRepository(db),
    circles: new D1CircleRepository(db),
    limiter: new RateLimiter(db),
  })
}
