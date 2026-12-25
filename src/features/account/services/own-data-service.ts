import { AppError } from "../../../shared/lib/app-error.ts"
import { formatDate, inMalaysia } from "../../../shared/lib/format-date.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { SavedAddress, Profile } from "../../profile/types/profile.ts"
import type { TaxProfile } from "../../profile/types/tax-profile.ts"
import type { ListedVehicle } from "../../vehicles/types/vehicle.ts"
import { dataPage } from "../lib/data-page.ts"
import { dataSections } from "../lib/data-sections.ts"
import type { AccountRepository } from "../repositories/account-repository.ts"

const HOUR = 60 * 60_000

type Dependencies = {
  repository: AccountRepository
  profiles: { get(user: AuthUser): Promise<Profile> }
  addresses: { list(user: AuthUser): Promise<SavedAddress[]> }
  taxProfiles: { list(user: AuthUser): Promise<TaxProfile[]> }
  vehicles: { listOwn(user: AuthUser): Promise<ListedVehicle[]> }
  avatars: Reader
  receipts: Reader
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}
type Reader = {
  read(viewer: AuthUser, id: string): Promise<ArrayBuffer | undefined>
}

/** Gathers what someone keeps here into one file for them. */
export class OwnDataService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** The records are read before it answers; the pictures while it is sent. */
  async open(user: AuthUser) {
    const { deps } = this
    if (!(await deps.limiter.allow(`own_data:${user.id}`, 5, HOUR))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Terlalu banyak muat turun. Cuba lagi selepas sejam."
      )
    }
    const [records, profile, addresses, taxProfiles, vehicles] =
      await Promise.all([
        deps.repository.read(user.id),
        deps.profiles.get(user),
        deps.addresses.list(user),
        deps.taxProfiles.list(user),
        deps.vehicles.listOwn(user),
      ])
    const { email, avatarId } = user
    const now = new Date()
    return {
      name: `kasih-bersama-${inMalaysia(now).day}.html`,
      parts: dataPage(
        dataSections({
          ...records,
          email,
          avatarId,
          profile,
          addresses,
          taxProfiles,
          vehicles,
        }),
        formatDate(now),
        async () => (avatarId ? deps.avatars.read(user, avatarId) : undefined),
        (photoId) => deps.receipts.read(user, photoId)
      ),
    }
  }
}
