import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { getDatabase } from "@/infrastructure/database"

import { D1AddressRepository } from "../repositories/d1-address-repository"
import { D1ProfileRepository } from "../repositories/d1-profile-repository"
import { AddressService } from "./address-service"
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
