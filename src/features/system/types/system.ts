import type { BRAND_TYPES } from "../../../infrastructure/database/schema/system.ts"

export type BrandType = (typeof BRAND_TYPES)[number]

/** The three lists of vehicles, each inside the one before. */
export type CatalogLevel = "brand" | "model" | "variant"

/** One row as super admins see it. */
export type CatalogRow = {
  id: string
  name: string
  isActive: boolean
  /** For a brand only. */
  type: BrandType | null
  /** Models of a brand, or variants of a model. Null for a variant. */
  children: number | null
}

export type CatalogNames = {
  brand: string | null
  model: string | null
  variant: string | null
}

/** A listed name by its id. Anything else stays as the text typed. */
export type CatalogPick = CatalogNames & {
  brandId: string | null
  modelId: string | null
  variantId: string | null
}

/** What the vehicle form offers. */
export type BrandChoice = {
  type: BrandType
  name: string
  models: { name: string; variants: string[] }[]
}

export type Place = { city: string; state: string }
export type PostcodeRow = Place & {
  id: string
  postcode: string
  isActive: boolean
}
export type PostcodeInput = Place & { postcode: string }
/** The one format of an address. `line` is its number and street. */
export type StreetAddress = PostcodeInput & { line: string }

/** Whether a model answered just now. `problem` is null when it did. */
export type AiHealth = {
  model: string
  milliseconds: number
  problem: string | null
}
