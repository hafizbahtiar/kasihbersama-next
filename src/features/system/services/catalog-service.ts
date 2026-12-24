import { BRAND_TYPES } from "../../../infrastructure/database/schema/system.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import { cleanText } from "../lib/address.ts"
import type { CatalogRepository } from "../repositories/catalog-repository.ts"
import type { CatalogLevel } from "../types/system.ts"
import { alreadyListed, parseActive, requireSuperAdmin } from "./access.ts"

const PARENTS = { model: "brand", variant: "model" } as const
const MAX_LENGTH = { brand: 40, model: 60, variant: 60 }

/** Brands, models and variants. Only `user` can be trusted. */
export class CatalogService {
  private readonly repository: CatalogRepository

  constructor(repository: CatalogRepository) {
    this.repository = repository
  }

  /** For the vehicle form of anyone signed in. */
  async listChoices() {
    return this.repository.listChoices()
  }

  async listBrands(user: AuthUser) {
    requireSuperAdmin(user)
    return this.repository.list("brand")
  }

  /** A brand with its models, or a model with its variants. */
  async open(user: AuthUser, level: "brand" | "model", id: unknown) {
    requireSuperAdmin(user)
    const parent = await this.repository.find(level, asId(id))
    return (
      parent && {
        parent,
        rows: await this.repository.list(
          level === "brand" ? "model" : "variant",
          parent.id
        ),
      }
    )
  }

  /** `parent` is a brand's type, a model's brand or a variant's model. */
  async add(user: AuthUser, level: unknown, parent: unknown, name: unknown) {
    requireSuperAdmin(user)
    const into = parseLevel(level)
    if (into === "brand") {
      if (!BRAND_TYPES.some((type) => type === parent)) {
        throw new AppError("system.choice.invalid", "Pilih jenis kenderaan.")
      }
    } else if (!(await this.repository.find(PARENTS[into], asId(parent)))) {
      throw notFound()
    }
    if (
      !(await this.repository.add(into, asId(parent), parseName(into, name)))
    ) {
      throw alreadyListed()
    }
  }

  async rename(user: AuthUser, level: unknown, id: unknown, name: unknown) {
    const row = await this.findRow(user, level, id)
    if (
      !(await this.repository.rename(
        row.level,
        row.id,
        parseName(row.level, name)
      ))
    ) {
      throw alreadyListed()
    }
  }

  async setActive(
    user: AuthUser,
    level: unknown,
    id: unknown,
    isActive: unknown
  ) {
    const row = await this.findRow(user, level, id)
    await this.repository.setActive(row.level, row.id, parseActive(isActive))
  }

  private async findRow(user: AuthUser, rawLevel: unknown, id: unknown) {
    requireSuperAdmin(user)
    const level = parseLevel(rawLevel)
    const row = await this.repository.find(level, asId(id))
    if (!row) {
      throw notFound()
    }
    return { level, id: row.id }
  }
}

const notFound = () =>
  new AppError("system.not_found", "Rekod ini tidak dijumpai.")

function parseLevel(value: unknown): CatalogLevel {
  if (value !== "brand" && value !== "model" && value !== "variant") {
    throw new AppError("system.choice.invalid", "Pilihan ini tidak sah.")
  }
  return value
}

function parseName(level: CatalogLevel, value: unknown) {
  const name = cleanText(value)
  // Some models are only a number, such as Porsche's 911.
  if (!/[\p{L}\p{N}]/u.test(name) || name.length > MAX_LENGTH[level]) {
    throw new AppError(
      "system.name.invalid",
      `Isi nama, tidak lebih ${MAX_LENGTH[level]} aksara.`
    )
  }
  return name
}
