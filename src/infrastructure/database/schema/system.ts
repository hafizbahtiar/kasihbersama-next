import { sql } from "drizzle-orm"
import {
  check,
  integer,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { createdAt, id } from "./columns.ts"

/**
 * Lists everyone picks from and only super admins change. Nothing here is ever
 * deleted: switching a row off hides it from the lists, while what already
 * refers to it keeps its name.
 */
const isActive = () => integer({ mode: "boolean" }).notNull().default(true)

/** Registrations keep these apart: Honda is one brand of each. */
export const BRAND_TYPES = ["car", "motorcycle"] as const

export const vehicleBrands = sqliteTable(
  "vehicle_brands",
  {
    id: id(),
    type: text({ enum: BRAND_TYPES }).notNull(),
    name: text().notNull(),
    isActive: isActive(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("vehicle_brands_name_key").on(t.type, sql`lower(${t.name})`),
    check("vehicle_brands_type_valid", sql`${t.type} in ('car', 'motorcycle')`),
    check(
      "vehicle_brands_name_length",
      sql`length(trim(${t.name})) between 1 and 40`
    ),
  ]
)

export const vehicleModels = sqliteTable(
  "vehicle_models",
  {
    id: id(),
    brandId: text()
      .notNull()
      .references(() => vehicleBrands.id),
    name: text().notNull(),
    isActive: isActive(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("vehicle_models_id_brand_key").on(t.id, t.brandId),
    uniqueIndex("vehicle_models_name_key").on(t.brandId, sql`lower(${t.name})`),
    check(
      "vehicle_models_name_length",
      sql`length(trim(${t.name})) between 1 and 60`
    ),
  ]
)

/** Such as "1.5 AV" of the Myvi. */
export const vehicleVariants = sqliteTable(
  "vehicle_variants",
  {
    id: id(),
    modelId: text()
      .notNull()
      .references(() => vehicleModels.id),
    name: text().notNull(),
    isActive: isActive(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("vehicle_variants_id_model_key").on(t.id, t.modelId),
    uniqueIndex("vehicle_variants_name_key").on(
      t.modelId,
      sql`lower(${t.name})`
    ),
    check(
      "vehicle_variants_name_length",
      sql`length(trim(${t.name})) between 1 and 60`
    ),
  ]
)

/** A few postcodes serve two towns, so each pair is a row. */
export const postcodes = sqliteTable(
  "postcodes",
  {
    id: id(),
    postcode: text().notNull(),
    city: text().notNull(),
    state: text().notNull(),
    isActive: isActive(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("postcodes_place_key").on(
      t.postcode,
      sql`lower(${t.city})`,
      t.state
    ),
    check(
      "postcodes_postcode_digits",
      sql`${t.postcode} glob '[0-9][0-9][0-9][0-9][0-9]'`
    ),
    check(
      "postcodes_city_length",
      sql`length(trim(${t.city})) between 1 and 60`
    ),
  ]
)

/**
 * Which model answers each use of AI. No row means the default. What is
 * offered is a list in code (`infrastructure/ai/models.ts`), checked again when read.
 */
export const aiSettings = sqliteTable("ai_settings", {
  use: text().primaryKey(),
  isActive: isActive(),
  provider: text().notNull(),
  model: text().notNull(),
  reasoning: text().notNull(),
})
