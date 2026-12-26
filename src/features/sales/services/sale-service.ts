import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia, isDay } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import { parseSen } from "../../../shared/lib/parse-number.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { SaleRepository } from "../repositories/sale-repository.ts"
import type { SaleFields } from "../types/sale.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: SaleRepository
  businesses: { listBusinesses(user: AuthUser): Promise<{ id: string }[]> }
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** What one's own businesses sold. Nobody else sees it, a circle neither. */
export class SaleService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  list(user: AuthUser, month: string) {
    return this.deps.repository.list(user.id, month)
  }

  listYears(user: AuthUser) {
    return this.deps.repository.listYears(user.id)
  }

  /** `newId`: see `asNewId`. */
  async add(
    user: AuthUser,
    businessId: unknown,
    raw: unknown,
    newId?: unknown
  ) {
    const fields = parseSale(raw)
    const business = (await this.deps.businesses.listBusinesses(user)).find(
      ({ id }) => id === businessId
    )
    if (!business) {
      throw new AppError(
        "sale.business.not_found",
        "Perniagaan ini tidak dijumpai. Muat semula halaman dan cuba lagi."
      )
    }
    await this.limit(`sale:add:${user.id}`, 200)
    await this.mustHaveCustomer(user, business.id, fields)
    await this.deps.repository.add(user.id, {
      ...fields,
      id: asNewId(newId),
      businessId: business.id,
    })
  }

  async edit(user: AuthUser, id: unknown, raw: unknown) {
    const fields = parseSale(raw)
    await this.limit(`sale:change:${user.id}`, 500)
    const { repository } = this.deps
    const saleId = typeof id === "string" ? id : ""
    const businessId = await repository.findBusinessId(user.id, saleId)
    mustExist(businessId !== undefined)
    await this.mustHaveCustomer(user, businessId!, fields)
    mustExist(await repository.update(user.id, saleId, fields))
  }

  async remove(user: AuthUser, id: unknown) {
    await this.limit(`sale:change:${user.id}`, 500)
    mustExist(
      typeof id === "string" && (await this.deps.repository.remove(user.id, id))
    )
  }

  /** Of the same business. The database refuses any other too. */
  private async mustHaveCustomer(
    user: AuthUser,
    businessId: string,
    { customerId }: SaleFields
  ) {
    if (
      customerId !== null &&
      !(await this.deps.repository.hasCustomer(user.id, businessId, customerId))
    ) {
      throw customerNotFound()
    }
  }

  private async limit(key: string, times: number) {
    if (!(await this.deps.limiter.allow(key, times, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Terlalu banyak perubahan hari ini. Cuba lagi esok."
      )
    }
  }
}

function parseSale(raw: unknown): SaleFields {
  const { amount, soldOn, note, customerId } = (raw ?? {}) as Record<
    string,
    unknown
  >
  const amountSen = parseSen(amount, "sale.amount.invalid")
  if (!amountSen) {
    throw new AppError("sale.amount.invalid", "Isi jumlah jualan.")
  }
  if (
    !isDay(soldOn) ||
    soldOn < "2000" ||
    soldOn > inMalaysia(new Date()).day
  ) {
    throw new AppError(
      "sale.date.invalid",
      "Pilih tarikh jualan, tidak lewat daripada hari ini."
    )
  }
  const text =
    typeof note === "string" ? note.replace(/[\s\p{C}]+/gu, " ").trim() : ""
  if (text.length > 200) {
    throw new AppError("sale.note.invalid", "Nota tidak lebih 200 aksara.")
  }
  if (customerId && typeof customerId !== "string") {
    throw customerNotFound()
  }
  return {
    amountSen,
    soldOn,
    note: text || null,
    customerId: (customerId as string | undefined) || null,
  }
}

const customerNotFound = () =>
  new AppError(
    "sale.customer.not_found",
    "Pelanggan ini tidak dijumpai. Muat semula halaman dan pilih semula."
  )

function mustExist(isFound: boolean) {
  if (!isFound) {
    throw new AppError(
      "sale.not_found",
      "Jualan ini tidak dijumpai. Muat semula halaman."
    )
  }
}
