import "server-only"

import { getTaxProfileService } from "@/features/profile/services"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1SaleRepository } from "../repositories/d1-sale-repository"
import { SaleService } from "./sale-service"

/** The only file in this feature that names concrete classes. */
export function getSaleService() {
  const db = getDatabase()
  return new SaleService({
    repository: new D1SaleRepository(db),
    businesses: getTaxProfileService(),
    limiter: new RateLimiter(db),
  })
}
