import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { D1CatalogRepository } from "@/features/system/repositories/d1-catalog-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1VehicleRepository } from "../repositories/d1-vehicle-repository"
import { VehicleService } from "./vehicle-service"

/** The only file in this feature that names concrete classes. */
export function getVehicleService() {
  const db = getDatabase()
  return new VehicleService({
    repository: new D1VehicleRepository(db),
    circles: new D1CircleRepository(db),
    catalog: new D1CatalogRepository(db),
    limiter: new RateLimiter(db),
  })
}
