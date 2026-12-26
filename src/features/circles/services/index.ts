import "server-only"

import { confirmPerson } from "@/features/auth/services"
import { clientIp } from "@/features/auth/services/client-ip"
import { getAppUrl } from "@/infrastructure/app-url"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"
import { getMailer } from "@/infrastructure/mail"

import { D1CircleRepository } from "../repositories/d1-circle-repository"
import { CircleService } from "./circle-service"

/** The only file in this feature that names concrete classes. */
export function getCircleService() {
  const db = getDatabase()
  return new CircleService({
    repository: new D1CircleRepository(db),
    limiter: new RateLimiter(db),
    confirm: async (user, proof) =>
      confirmPerson(user, proof, await clientIp()),
    getMailer,
    appUrl: getAppUrl(),
  })
}
