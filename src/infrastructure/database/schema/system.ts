import { sql } from "drizzle-orm"
import {
  check,
  index,
  primaryKey,
  integer,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { createdAt, id, isOneOf } from "./columns.ts"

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
export const aiSettings = sqliteTable(
  "ai_settings",
  {
    use: text().primaryKey(),
    isActive: isActive(),
    provider: text().notNull(),
    model: text().notNull(),
    reasoning: text().notNull(),
  },
  (t) => [
    check("ai_settings_is_active_valid", sql`${t.isActive} in (0, 1)`),
    check("ai_settings_use_length", sql`length(${t.use}) between 1 and 40`),
    check(
      "ai_settings_provider_length",
      sql`length(${t.provider}) between 1 and 40`
    ),
    check(
      "ai_settings_model_length",
      sql`length(${t.model}) between 1 and 100`
    ),
    check(
      "ai_settings_reasoning_valid",
      isOneOf(t.reasoning, ["off", "low", "medium", "high", "xhigh", "max"])
    ),
  ]
)

export const SYSTEM_ACTIONS = [
  "account_suspended",
  "account_restored",
  "circle_erased",
  "ai_changed",
] as const

/** What super admins did that nobody else would see. Written with the change. */
export const systemEvents = sqliteTable(
  "system_events",
  {
    id: id(),
    actorId: text().references(() => users.id, { onDelete: "set null" }),
    action: text({ enum: SYSTEM_ACTIONS }).notNull(),
    userId: text().references(() => users.id, { onDelete: "set null" }),
    /** The id of an erased circle, or what was chosen for AI. No names. */
    subject: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index("system_events_actor_idx").on(t.actorId),
    index("system_events_user_idx").on(t.userId),
    check("system_events_action_valid", isOneOf(t.action, SYSTEM_ACTIONS)),
  ]
)

export const FILE_OWNERS = ["user", "avatar", "circle"] as const

/**
 * Pictures of an erased account that are still stored. Written in the batch that
 * erases it, when nothing else is left to say whose they were, and gone once
 * they are. Bare ids, as what they named no longer exists.
 */
export const fileErasures = sqliteTable(
  "file_erasures",
  {
    kind: text({ enum: FILE_OWNERS }).notNull(),
    subjectId: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.subjectId] }),
    check("file_erasures_kind_valid", isOneOf(t.kind, FILE_OWNERS)),
  ]
)
