import { AppError } from "../../../shared/lib/app-error.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { parsePhone } from "../../profile/lib/phone.ts"
import { parseAddress } from "../../system/lib/address.ts"
import type { CustomerRepository } from "../repositories/customer-repository.ts"
import {
  type CustomerFields,
  MAX_CUSTOMERS,
  SHOWN_PURCHASES,
} from "../types/customer.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: CustomerRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** Who buys from one's own businesses. Never shared, logged or sent to an AI. */
export class CustomerService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  list(user: AuthUser, businessId: string) {
    return this.deps.repository.list(user.id, businessId)
  }

  async listPurchases(user: AuthUser, id: unknown) {
    return typeof id === "string"
      ? this.deps.repository.listPurchases(user.id, id, SHOWN_PURCHASES)
      : []
  }

  /** `newId`: see `asNewId`. */
  async add(
    user: AuthUser,
    businessId: unknown,
    raw: unknown,
    newId?: unknown
  ) {
    const fields = parseCustomer(raw)
    await this.limit(`customer:add:${user.id}`, 200)
    const isAdded =
      typeof businessId === "string" &&
      (await this.deps.repository.add(
        user.id,
        businessId,
        { id: asNewId(newId), ...fields },
        MAX_CUSTOMERS
      ))
    if (!isAdded) {
      throw new AppError(
        "customer.not_added",
        `Perniagaan ini tidak dijumpai, atau sudah ada ${MAX_CUSTOMERS} pelanggan.`
      )
    }
  }

  async edit(user: AuthUser, id: unknown, raw: unknown) {
    const fields = parseCustomer(raw)
    await this.limit(`customer:change:${user.id}`, 500)
    mustExist(
      typeof id === "string" &&
        (await this.deps.repository.update(user.id, id, fields))
    )
  }

  async remove(user: AuthUser, id: unknown) {
    await this.limit(`customer:change:${user.id}`, 500)
    mustExist(
      typeof id === "string" && (await this.deps.repository.remove(user.id, id))
    )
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

function parseCustomer(raw: unknown): CustomerFields {
  const { name, phone, note } = (raw ?? {}) as Record<string, unknown>
  const cleanName = clean(name).replace(/\s+/g, " ")
  if (!cleanName || cleanName.length > 200) {
    throw new AppError(
      "customer.name.invalid",
      "Isi nama pelanggan, tidak lebih 200 aksara."
    )
  }
  return {
    name: cleanName,
    phone: parsePhone(phone),
    ...parseOptionalAddress(raw),
    note: parseText(note, 500, "Nota"),
  }
}

/** None at all, or a whole one: a delivery cannot go to half an address. */
function parseOptionalAddress(raw: unknown) {
  const { line, postcode, city } = (raw ?? {}) as Record<string, unknown>
  // A state alone is only what the postcode had filled in.
  return [line, postcode, city].some((part) => clean(part))
    ? parseAddress(raw)
    : { line: null, postcode: null, city: null, state: null }
}

function parseText(value: unknown, max: number, label: string) {
  const text = clean(value)
  if (text.length > max) {
    throw new AppError(
      "customer.text.invalid",
      `${label} tidak lebih ${max} aksara.`
    )
  }
  return text || null
}

/** Without invisible characters. Lines stay. */
const clean = (value: unknown) =>
  typeof value === "string"
    ? value
        .replaceAll("\r\n", "\n")
        .replace(/[^\S\n]+/g, " ")
        .replace(/[^\P{C}\n]/gu, "")
        .trim()
    : ""

function mustExist(isFound: boolean) {
  if (!isFound) {
    throw new AppError(
      "customer.not_found",
      "Pelanggan ini tidak dijumpai. Muat semula halaman."
    )
  }
}
