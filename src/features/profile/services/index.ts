import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"
import { getFileStore } from "@/infrastructure/storage"

import { D1AddressRepository } from "../repositories/d1-address-repository"
import { D1AvatarRepository } from "../repositories/d1-avatar-repository"
import { D1ProfileRepository } from "../repositories/d1-profile-repository"
import { AddressService } from "./address-service"
import { AvatarService } from "./avatar-service"
import { ProfileService } from "./profile-service"

/** The only file in this feature that names concrete classes. */
export function getProfileService() {
  const db = getDatabase()
  return new ProfileService({
    repository: new D1ProfileRepository(db),
    circles: new D1CircleRepository(db),
  })
}

export const getAddressService = () =>
  new AddressService(new D1AddressRepository(getDatabase()))

export function getAvatarService() {
  const db = getDatabase()
  return new AvatarService({
    repository: new D1AvatarRepository(db),
    files: getFileStore(),
    limiter: new RateLimiter(db),
  })
}
