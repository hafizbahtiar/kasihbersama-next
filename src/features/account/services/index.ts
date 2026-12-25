import "server-only"

import { after } from "next/server"

import { getAuthService, getSecondStepService } from "@/features/auth/services"
import {
  getAddressService,
  getAvatarService,
  getProfileService,
  getTaxProfileService,
} from "@/features/profile/services"
import { getReceiptPhotos } from "@/features/tasks/services"
import { getVehicleService } from "@/features/vehicles/services"
import { getAppUrl } from "@/infrastructure/app-url"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"
import { getMailer } from "@/infrastructure/mail"
import { logError } from "@/shared/lib/log-error"

import { D1AccountRepository } from "../repositories/d1-account-repository"
import { AccountService } from "./account-service"
import { OwnDataService } from "./own-data-service"

/** The only file in this feature that names concrete classes. */
export const getAccountService = () =>
  new AccountService({
    repository: new D1AccountRepository(getDatabase()),
    confirm: async (user, { password, code }, ip) => {
      await getAuthService().confirmPassword(user.email, password, ip)
      // Last, because a code works once.
      await getSecondStepService().confirmIfOn(user.id, code)
    },
    receipts: getReceiptPhotos(),
    avatars: getAvatarService(),
    getMailer,
    appUrl: getAppUrl(),
    defer: (work) =>
      after(() => work().catch((cause) => logError("Account email:", cause))),
  })

export function getOwnDataService() {
  const db = getDatabase()
  return new OwnDataService({
    repository: new D1AccountRepository(db),
    profiles: getProfileService(),
    addresses: getAddressService(),
    taxProfiles: getTaxProfileService(),
    vehicles: getVehicleService(),
    avatars: getAvatarService(),
    receipts: getReceiptPhotos(),
    limiter: new RateLimiter(db),
  })
}
