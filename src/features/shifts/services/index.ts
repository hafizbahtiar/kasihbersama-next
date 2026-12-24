import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { D1PersonRepository } from "@/features/persons/repositories/d1-person-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1ShiftRepository } from "../repositories/d1-shift-repository"
import { ShiftService } from "./shift-service"

/** The only file in this feature that names concrete classes. */
export function getShiftService() {
  const db = getDatabase()
  return new ShiftService({
    repository: new D1ShiftRepository(db),
    circles: new D1CircleRepository(db),
    persons: new D1PersonRepository(db),
    limiter: new RateLimiter(db),
  })
}
