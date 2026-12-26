import "server-only"

import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1CustomerRepository } from "../repositories/d1-customer-repository"
import { CustomerService } from "./customer-service"

/** The only file in this feature that names concrete classes. */
export function getCustomerService() {
  const db = getDatabase()
  return new CustomerService({
    repository: new D1CustomerRepository(db),
    limiter: new RateLimiter(db),
  })
}
