import type { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import type { MyInvois } from "../../../infrastructure/lhdn/my-invois.ts"
import type { SecretBox } from "../../../infrastructure/security/secret-box.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import { parseEmail } from "../../auth/lib/validation.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import { cleanText } from "../../system/lib/address.ts"
import { cleanTin, isTin } from "../../tasks/lib/lhdn-codes.ts"
import { planOf } from "../../plans/lib/plan.ts"
import type { Business } from "../../tasks/types/task.ts"
import { parsePhone } from "../lib/phone.ts"
import type { TaxProfileRepository } from "../repositories/tax-profile-repository.ts"
import {
  MAX_TAX_PROFILES,
  TAX_ID_TYPES,
  type TaxIdType,
  type TaxProfile,
  type TaxProfileSummary,
} from "../types/tax-profile.ts"

type Dependencies = {
  repository: TaxProfileRepository
  getSecretBox: () => SecretBox
  /** Undefined without a key for LHDN. */
  lhdn?: Pick<MyInvois, "matches">
  limiter: Pick<RateLimiter, "allow">
}
const DAY = 24 * 60 * 60_000

type Numbers = Pick<TaxProfile, "tin" | "idNumber">

/** Everyone sees and changes only their own. Only `user` can be trusted. */
export class TaxProfileService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async list(user: AuthUser): Promise<TaxProfile[]> {
    const rows = await this.deps.repository.list(user.id)
    return rows.map((row) => this.asWhole(user, row))
  }

  /** Whole, for a form or to copy. `listSummaries` says which there are. */
  async get(user: AuthUser, id: unknown): Promise<TaxProfile> {
    return this.asWhole(user, await this.find(user, id))
  }

  /** What spending can be marked for. */
  async listBusinesses(user: AuthUser): Promise<Business[]> {
    const rows = await this.deps.repository.list(user.id)
    return rows
      .filter(({ idType }) => idType === "BRN")
      .map(({ id, name }) => ({ id, name }))
  }

  /** The page sends this with every tab, so the numbers are not in it. */
  async listSummaries(user: AuthUser): Promise<TaxProfileSummary[]> {
    const rows = await this.deps.repository.list(user.id)
    return rows.map(({ id, idType, name, sealed, checkedAt }) => {
      const numbers = this.open(user, id, sealed)
      return {
        id,
        idType,
        name,
        tin: mask(numbers?.tin ?? ""),
        hasBoth: Boolean(numbers?.tin && numbers.idNumber),
        isReadable: numbers !== undefined,
        checkedAt: numbers ? checkedAt : null,
      }
    })
  }

  /** `newId`: see `asNewId`. */
  async add(user: AuthUser, raw: unknown, newId?: unknown) {
    const { repository } = this.deps
    const { profile } = this.seal(user, asNewId(newId), raw)
    const { businesses } = planOf(user)
    if (await repository.add(user.id, profile, MAX_TAX_PROFILES, businesses)) {
      return
    }
    const rows = await repository.list(user.id)
    // Sent again, the last one allowed is there already.
    if (!rows.some(({ id }) => id === profile.id)) {
      if (rows.length < MAX_TAX_PROFILES) {
        throw tooManyBusinesses(user)
      }
      throw new AppError(
        "tax_profile.limit",
        `Anda boleh menyimpan hingga ${MAX_TAX_PROFILES} maklumat cukai. Padam satu dahulu.`
      )
    }
  }

  async edit(user: AuthUser, id: unknown, raw: unknown) {
    const before = await this.find(user, id)
    const { profile, numbers } = this.seal(user, before.id, raw)
    const known = this.open(user, before.id, before.sealed)
    const isSame =
      profile.idType === before.idType &&
      numbers.tin === known?.tin &&
      numbers.idNumber === known.idNumber
    const isDone = await this.deps.repository.update(
      user.id,
      { ...profile, checkedAt: isSame ? before.checkedAt : null },
      planOf(user).businesses
    )
    if (!isDone && profile.idType === "BRN") {
      throw tooManyBusinesses(user)
    }
    mustBeFree(isDone)
  }

  /** Asks LHDN whether the TIN belongs to the identity number. */
  async check(user: AuthUser, id: unknown) {
    const { lhdn, limiter, repository } = this.deps
    const profile = await this.find(user, id)
    const numbers = this.open(user, profile.id, profile.sealed)
    if (numbers && profile.checkedAt) {
      // LHDN wants an answer kept, not asked for again.
      return
    }
    const { tin, idNumber } = numbers ?? {}
    if (!tin || !idNumber) {
      throw new AppError(
        "tax_profile.check.incomplete",
        "Isi TIN dan nombor pengenalan dahulu untuk menyemaknya."
      )
    }
    if (!lhdn) {
      throw unavailable()
    }
    if (!(await limiter.allow(`lhdn:check:${user.id}`, 10, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    // LHDN allows 60 a minute for the one key everyone shares.
    if (!(await limiter.allow("lhdn:check", 50, 60_000))) {
      throw unavailable()
    }
    const isMatch = await lhdn
      .matches(tin, profile.idType, idNumber)
      .catch((cause: unknown) => {
        logError("Checking with LHDN:", cause)
        throw unavailable()
      })
    if (!isMatch) {
      throw new AppError(
        "tax_profile.check.mismatch",
        "LHDN tidak menemui padanan TIN dan nombor pengenalan ini. Semak kedua-duanya di MyTax."
      )
    }
    if (!(await repository.markChecked(user.id, profile.id, profile.sealed))) {
      throw new AppError(
        "tax_profile.changed",
        "Maklumat ini baru sahaja berubah. Muat semula dan semak lagi."
      )
    }
  }

  async remove(user: AuthUser, id: unknown) {
    const { id: profileId } = await this.find(user, id)
    mustBeFree(await this.deps.repository.remove(user.id, profileId))
  }

  private async find(user: AuthUser, id: unknown) {
    const profile = (await this.deps.repository.list(user.id)).find(
      (each) => each.id === id
    )
    if (!profile) {
      throw notFound()
    }
    return profile
  }

  private seal(user: AuthUser, id: string, raw: unknown) {
    const { tin, idNumber, ...profile } = parseTaxProfile(raw)
    const numbers: Numbers = { tin, idNumber }
    const sealed = this.deps
      .getSecretBox()
      .seal(JSON.stringify(numbers), contextOf(user, id))
    return { numbers, profile: { id, ...profile, sealed, checkedAt: null } }
  }

  private asWhole(
    user: AuthUser,
    {
      sealed,
      ...row
    }: Awaited<ReturnType<TaxProfileRepository["list"]>>[number]
  ): TaxProfile {
    const numbers = this.open(user, row.id, sealed)
    return {
      ...row,
      tin: numbers?.tin ?? "",
      idNumber: numbers?.idNumber ?? "",
      // LHDN's answer was about numbers nobody can read any more.
      checkedAt: numbers ? row.checkedAt : null,
      sstNo: row.sstNo ?? "",
      email: row.email ?? "",
      phone: row.phone ?? "",
      addressId: row.addressId ?? "",
    }
  }

  /** Undefined with a lost key: the rest of the profile page must still open. */
  private open(user: AuthUser, id: string, sealed: string) {
    try {
      return JSON.parse(
        this.deps.getSecretBox().open(sealed, contextOf(user, id))
      ) as Numbers
    } catch {
      // Not the cause, which can repeat what was inside.
      logError("Tax profiles:", new Error(`${id} cannot be opened.`))
      return undefined
    }
  }
}

const contextOf = (user: AuthUser, id: string) => `tax-profile:${user.id}:${id}`

const mask = (tin: string) =>
  tin && `${tin.slice(0, 2)}${"•".repeat(4)}${tin.slice(-3)}`

function tooManyBusinesses(user: AuthUser) {
  const { name, businesses } = planOf(user)
  return new AppError(
    "tax_profile.business_limit",
    `Pelan ${name} membenarkan hingga ${businesses} perniagaan. Padam satu yang tidak digunakan dahulu.`
  )
}

function mustBeFree(isDone: boolean) {
  if (!isDone) {
    throw new AppError(
      "tax_profile.in_use",
      "Masih ada bil atau belanja untuk perniagaan ini. Tukar kepada diri sendiri atau buang dahulu, supaya jumlah anda tidak bercampur."
    )
  }
}

const notFound = () =>
  new AppError("tax_profile.not_found", "Maklumat cukai ini tidak dijumpai.")
const unavailable = () =>
  new AppError(
    "tax_profile.check.unavailable",
    "LHDN tidak dapat dihubungi sekarang. Maklumat anda masih tersimpan. Cuba lagi nanti."
  )

const ID_NUMBERS: Record<TaxIdType, [pattern: RegExp, message: string]> = {
  NRIC: [/^\d{12}$/, "Isi nombor MyKad dengan 12 angka."],
  PASSPORT: [/^[A-Z0-9]{5,20}$/, "Semak nombor pasport."],
  ARMY: [/^[A-Z0-9]{4,20}$/, "Semak nombor tentera."],
  BRN: [/^\d{12}$/, "Isi nombor SSM yang baharu, 12 angka."],
}

function parseTaxProfile(raw: unknown) {
  const fields = (raw ?? {}) as Record<string, unknown>
  const idType = TAX_ID_TYPES.find((type) => type === fields.idType)
  if (!idType) {
    throw invalid("Pilih jenis daripada senarai.")
  }
  const name = cleanText(fields.name)
  if (!name || name.length > 300) {
    throw invalid("Isi nama penuh, tidak lebih 300 aksara.")
  }
  const number = (value: unknown) =>
    cleanText(value).replace(/[\s-]/g, "").toUpperCase()
  const idNumber = number(fields.idNumber)
  const [pattern, message] = ID_NUMBERS[idType]
  if (idNumber && !pattern.test(idNumber)) {
    throw invalid(message)
  }
  const isBusiness = idType === "BRN"
  const tin = cleanTin(number(fields.tin))
  // LHDN lets a person give either one (Specific Guideline 4.10, 3.5.4).
  // A business can start with its name: spending is marked for it, and its
  // numbers matter only once a seller asks.
  if (!isBusiness && !idNumber && !tin) {
    throw invalid("Isi nombor pengenalan atau TIN. Satu sudah cukup.")
  }
  if (tin && !isTin(tin)) {
    throw invalid(
      `Semak TIN. Contohnya ${isBusiness ? "C2584563200" : "IG115002000"}.`
    )
  }
  const sstNo = isBusiness ? cleanText(fields.sstNo).toUpperCase() : ""
  if (sstNo && !/^[A-Z0-9;-]{4,35}$/.test(sstNo)) {
    throw invalid("Semak nombor SST. Contohnya W10-1808-32000001.")
  }
  return {
    idType,
    name,
    idNumber,
    tin,
    sstNo: sstNo || null,
    email: cleanText(fields.email) ? parseEmail(fields.email) : null,
    phone: parsePhone(fields.phone),
    addressId: asId(fields.addressId) || null,
  }
}

const invalid = (message: string) =>
  new AppError("tax_profile.invalid", message)
