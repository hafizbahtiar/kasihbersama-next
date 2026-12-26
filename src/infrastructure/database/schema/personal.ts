import { sql } from "drizzle-orm"
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circleMembers } from "./circle.ts"
import { ICON_NAMES, createdAt, id, isOneOf } from "./columns.ts"
import { vehicleBrands, vehicleModels, vehicleVariants } from "./system.ts"

export const VEHICLE_KINDS = [
  "car",
  "suv",
  "mpv",
  "pickup",
  "van",
  "motorcycle",
  "lorry",
  "other",
] as const
export const FUELS = ["petrol", "diesel", "hybrid", "electric"] as const
export const TRANSMISSIONS = ["auto", "manual"] as const
export const SERVICE_KINDS = [
  "routine",
  "tyres",
  "brakes",
  "battery",
  "aircond",
  "repair",
  "other",
] as const

/**
 * What belongs to one person, not to a circle, so it carries no `circle_id`. A
 * circle sees only what a row in a `*_shares` table lets it see. That row hangs
 * on the owner's membership: leaving or being removed ends the sharing.
 */
export const profiles = sqliteTable(
  "profiles",
  {
    userId: text()
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    phone: text(),
    /** A day as `YYYY-MM-DD`. */
    birthDate: text(),
  },
  (t) => [
    check("profiles_phone_length", sql`length(${t.phone}) <= 20`),
    check(
      "profiles_birth_date_date",
      sql`${t.birthDate} is null or ${t.birthDate} is date(${t.birthDate})`
    ),
  ]
)

/** No circle sees these. */
export const addresses = sqliteTable(
  "addresses",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** What they call it, such as "Rumah" or "Pejabat". */
    label: text().notNull(),
    line: text().notNull(),
    postcode: text().notNull(),
    city: text().notNull(),
    state: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("addresses_user_idx").on(t.userId),
    check(
      "addresses_label_length",
      sql`length(trim(${t.label})) between 1 and 40`
    ),
  ]
)

/**
 * What a seller needs to issue an e-invoice to this person or their business. No
 * circle sees these.
 */
export const taxProfiles = sqliteTable(
  "tax_profiles",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** In LHDN's words. `BRN` is a business. */
    idType: text({ enum: ["NRIC", "PASSPORT", "ARMY", "BRN"] }).notNull(),
    name: text().notNull(),
    /** The TIN and identity number, encrypted. See `TaxProfileService`. */
    sealed: text().notNull(),
    sstNo: text(),
    email: text(),
    phone: text(),
    addressId: text().references(() => addresses.id, { onDelete: "set null" }),
    /** When LHDN said its two numbers belong together. */
    checkedAt: integer({ mode: "timestamp_ms" }),
    /** What a business is marked with. Null until its owner picks one. */
    icon: text({ enum: ICON_NAMES }),
    createdAt: createdAt(),
  },
  (t) => [
    index("tax_profiles_user_idx").on(t.userId),
    // For foreign keys: what is spent on a business names its owner too.
    unique("tax_profiles_id_user_key").on(t.id, t.userId),
    index("tax_profiles_address_idx").on(t.addressId),
    check(
      "tax_profiles_id_type_valid",
      isOneOf(t.idType, ["NRIC", "PASSPORT", "ARMY", "BRN"])
    ),
    check("tax_profiles_icon_valid", isOneOf(t.icon, ICON_NAMES)),
    check(
      "tax_profiles_name_length",
      sql`length(trim(${t.name})) between 1 and 300`
    ),
  ]
)

/** Who buys from one's own business. They need no account, and only its owner sees them. */
export const businessCustomers = sqliteTable(
  "business_customers",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    businessId: text().notNull(),
    name: text().notNull(),
    phone: text(),
    /** All of the address, or none of it. As in `addresses`. */
    line: text(),
    postcode: text(),
    city: text(),
    state: text(),
    note: text(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.businessId, t.ownerId],
      foreignColumns: [taxProfiles.id, taxProfiles.userId],
    }),
    // What a sale refers to, so it cannot name another business's customer.
    unique("business_customers_id_business_key").on(t.id, t.businessId),
    index("business_customers_owner_idx").on(t.ownerId),
    index("business_customers_business_idx").on(t.businessId),
    check(
      "business_customers_name_length",
      sql`length(${t.name}) between 1 and 200`
    ),
    check(
      "business_customers_address_whole",
      sql`(${t.line} is null) + (${t.postcode} is null) + (${t.city} is null) + (${t.state} is null) in (0, 4)`
    ),
    check("business_customers_note_length", sql`length(${t.note}) <= 500`),
  ]
)

/** What one's own business sold: a total, or one customer's order. */
export const businessSales = sqliteTable(
  "business_sales",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    businessId: text().notNull(),
    soldOn: text().notNull(),
    amountSen: integer().notNull(),
    note: text(),
    customerId: text(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.businessId, t.ownerId],
      foreignColumns: [taxProfiles.id, taxProfiles.userId],
    }),
    // Null while a customer is unknown. Removing one empties it first.
    foreignKey({
      columns: [t.customerId, t.businessId],
      foreignColumns: [businessCustomers.id, businessCustomers.businessId],
    }),
    index("business_sales_customer_idx").on(t.customerId),
    index("business_sales_owner_idx").on(t.ownerId, t.soldOn),
    index("business_sales_business_idx").on(t.businessId),
    check("business_sales_amount_valid", sql`${t.amountSen} > 0`),
    check("business_sales_note_length", sql`length(${t.note}) <= 200`),
  ]
)

export const profileShares = sqliteTable(
  "profile_shares",
  {
    circleId: text().notNull(),
    userId: text().notNull(),
    phone: integer({ mode: "boolean" }).notNull().default(false),
    birthDate: integer({ mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.circleId, t.userId] }),
    index("profile_shares_user_idx").on(t.userId),
    foreignKey({
      columns: [t.circleId, t.userId],
      foreignColumns: [circleMembers.circleId, circleMembers.userId],
    }).onDelete("cascade"),
  ]
)

export const vehicles = sqliteTable(
  "vehicles",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** What the family calls it, such as "Myvi mak". */
    name: text().notNull(),
    plate: text().notNull(),
    /** The last day each is valid, as `YYYY-MM-DD`. */
    roadTaxOn: text(),
    insuranceOn: text(),
    kind: text({ enum: VEHICLE_KINDS }).notNull(),
    /** From the system's lists. What is not on them is kept as typed below. */
    brandId: text().references(() => vehicleBrands.id),
    modelId: text(),
    variantId: text(),
    brand: text(),
    model: text(),
    variant: text(),
    year: integer(),
    color: text(),
    fuel: text({ enum: FUELS }),
    transmission: text({ enum: TRANSMISSIONS }),
    engineCc: integer(),
    /** As on the registration card. Never shown to a circle. */
    chassisNumber: text(),
    engineNumber: text(),
    createdAt: createdAt(),
    /** When the plate or chassis number was last set. See `hasConflict`. */
    numbersAt: createdAt(),
  },
  (t) => [
    unique("vehicles_id_owner_key").on(t.id, t.ownerId),
    unique("vehicles_owner_plate_key").on(t.ownerId, t.plate),
    unique("vehicles_owner_chassis_key").on(t.ownerId, t.chassisNumber),
    // Across owners they may repeat: it is not known who is right.
    index("vehicles_plate_idx").on(t.plate),
    index("vehicles_chassis_idx").on(t.chassisNumber),
    foreignKey({
      columns: [t.modelId, t.brandId],
      foreignColumns: [vehicleModels.id, vehicleModels.brandId],
    }),
    foreignKey({
      columns: [t.variantId, t.modelId],
      foreignColumns: [vehicleVariants.id, vehicleVariants.modelId],
    }),
    check(
      "vehicles_catalog",
      sql`(${t.modelId} is null or ${t.brandId} is not null)
        and (${t.variantId} is null or ${t.modelId} is not null)
        and (${t.brandId} is null or ${t.brand} is null)
        and (${t.modelId} is null or ${t.model} is null)
        and (${t.variantId} is null or ${t.variant} is null)`
    ),
    check("vehicles_kind_valid", isOneOf(t.kind, VEHICLE_KINDS)),
    check("vehicles_fuel_valid", isOneOf(t.fuel, FUELS)),
    check(
      "vehicles_transmission_valid",
      isOneOf(t.transmission, TRANSMISSIONS)
    ),
    check(
      "vehicles_numbers",
      sql`coalesce(${t.year}, 2000) between 1900 and 2100
        and coalesce(${t.engineCc}, 1) > 0`
    ),
    check(
      "vehicles_name_length",
      sql`length(trim(${t.name})) between 1 and 80`
    ),
    check(
      "vehicles_plate_length",
      sql`length(trim(${t.plate})) between 1 and 15`
    ),
    check(
      "vehicles_dates",
      sql`(${t.roadTaxOn} is null or ${t.roadTaxOn} is date(${t.roadTaxOn}))
        and (${t.insuranceOn} is null or ${t.insuranceOn} is date(${t.insuranceOn}))`
    ),
  ]
)

export const vehicleServices = sqliteTable(
  "vehicle_services",
  {
    id: id(),
    vehicleId: text()
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    kind: text({ enum: SERVICE_KINDS }).notNull(),
    servicedOn: text().notNull(),
    mileageKm: integer(),
    workshop: text(),
    costSen: integer(),
    note: text(),
    nextOn: text(),
    nextMileageKm: integer(),
    createdAt: createdAt(),
  },
  (t) => [
    index("vehicle_services_vehicle_idx").on(t.vehicleId, t.servicedOn),
    check("vehicle_services_kind_valid", isOneOf(t.kind, SERVICE_KINDS)),
    check(
      "vehicle_services_dates",
      sql`${t.servicedOn} is date(${t.servicedOn})
        and (${t.nextOn} is null or ${t.nextOn} is date(${t.nextOn}))`
    ),
    check(
      "vehicle_services_numbers",
      sql`coalesce(${t.mileageKm}, 0) >= 0 and coalesce(${t.costSen}, 0) >= 0
        and coalesce(${t.nextMileageKm}, 0) >= 0`
    ),
  ]
)

export const vehicleShares = sqliteTable(
  "vehicle_shares",
  {
    circleId: text().notNull(),
    vehicleId: text().notNull(),
    /** Ties the vehicle to its owner's own membership, not to anyone's. */
    ownerId: text().notNull(),
    /** `info` is the name, plate and dates. `services` adds the history. */
    level: text({ enum: ["info", "services"] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.circleId, t.vehicleId] }),
    index("vehicle_shares_vehicle_idx").on(t.vehicleId),
    index("vehicle_shares_member_idx").on(t.circleId, t.ownerId),
    foreignKey({
      columns: [t.vehicleId, t.ownerId],
      foreignColumns: [vehicles.id, vehicles.ownerId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.circleId, t.ownerId],
      foreignColumns: [circleMembers.circleId, circleMembers.userId],
    }).onDelete("cascade"),
    check(
      "vehicle_shares_level_valid",
      sql`${t.level} in ('info', 'services')`
    ),
  ]
)
