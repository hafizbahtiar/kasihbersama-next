import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1PersonRepository } from "../repositories/d1-person-repository"
import { PersonService } from "./person-service"

/** The only file in this feature that names concrete classes. */
export function getPersonService() {
  const db = getDatabase()
  return new PersonService({
    repository: new D1PersonRepository(db),
    circles: new D1CircleRepository(db),
    limiter: new RateLimiter(db),
  })
}
