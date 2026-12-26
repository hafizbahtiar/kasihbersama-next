import { AppError } from "../../../shared/lib/app-error.ts"
import { formatDate, inMalaysia } from "../../../shared/lib/format-date.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { SavedAddress, Profile } from "../../profile/types/profile.ts"
import type { TaxProfile } from "../../profile/types/tax-profile.ts"
import type { Business } from "../../tasks/types/task.ts"
import type { ListedVehicle } from "../../vehicles/types/vehicle.ts"
import { dataPage } from "../lib/data-page.ts"
import { dataSections, yearSections } from "../lib/data-sections.ts"
import type { AccountRepository } from "../repositories/account-repository.ts"

const HOUR = 60 * 60_000

type Dependencies = {
  repository: AccountRepository
  profiles: { get(user: AuthUser): Promise<Profile> }
  addresses: { list(user: AuthUser): Promise<SavedAddress[]> }
  taxProfiles: {
    list(user: AuthUser): Promise<TaxProfile[]>
    listBusinesses(user: AuthUser): Promise<Business[]>
  }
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
    await this.limit(`own_data:${user.id}`, 5)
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
        {
          title: "Data saya",
          notes: [
            `Kasih Bersama, ${formatDate(now)}`,
            "Fail ini mengandungi maklumat peribadi anda. Simpan di tempat yang selamat.",
          ],
        },
        dataSections({
          ...records,
          email,
          avatarId,
          profile,
          addresses,
          taxProfiles,
          vehicles,
        }),
        async () => (avatarId ? deps.avatars.read(user, avatarId) : undefined),
        (photoId) => deps.receipts.read(user, photoId)
      ),
    }
  }

  /** What one of their businesses spent and sold in a year, with the pictures. */
  async openYear(user: AuthUser, businessId: string, year: string) {
    const { deps } = this
    await this.limit(`own_data:year:${user.id}`, 20)
    const business = (await deps.taxProfiles.listBusinesses(user)).find(
      ({ id }) => id === businessId
    )
    if (!business || !/^20\d\d$/.test(year)) {
      throw new AppError(
        "own_data.year.not_found",
        "Fail ini tidak dijumpai. Buka halaman perniagaan itu dan cuba lagi."
      )
    }
    const records = await deps.repository.read(user.id)
    // Only what a file name can hold on any device.
    const slug = business.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
    return {
      name: `rekod-${slug || "perniagaan"}-${year}.html`,
      parts: dataPage(
        {
          title: `${business.name}, ${year}`,
          notes: [
            `Kasih Bersama, ${formatDate(new Date())}`,
            "Senarai jualan, bil dan belanja yang direkodkan. Anggaran untung ialah jualan ditolak belanja. Ia bukan akaun atau penyata cukai: semak apa yang boleh dituntut dengan LHDN atau akauntan.",
          ],
        },
        yearSections(records, business, year),
        async () => undefined,
        (photoId) => deps.receipts.read(user, photoId)
      ),
    }
  }

  private async limit(key: string, times: number) {
    if (!(await this.deps.limiter.allow(key, times, HOUR))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Terlalu banyak muat turun. Cuba lagi selepas sejam."
      )
    }
  }
}
