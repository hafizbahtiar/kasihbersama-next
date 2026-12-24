import { sql } from "drizzle-orm"
import {
  type AnySQLiteColumn,
  check,
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circles } from "./circle.ts"
import { createdAt, id, isOneOf, timestamp } from "./columns.ts"

export const LIST_TYPES = ["shopping", "checklist"] as const

const listColumns = () => ({
  type: text({ enum: LIST_TYPES }).notNull(),
  title: text().notNull(),
  createdAt: createdAt(),
})
const listChecks = (
  name: string,
  t: Record<"type" | "title", AnySQLiteColumn>
) => [
  check(`${name}_type_valid`, isOneOf(t.type, LIST_TYPES)),
  check(
    `${name}_title_length`,
    sql`length(trim(${t.title})) between 1 and 100`
  ),
]

const itemColumns = () => ({
  listId: text().notNull(),
  name: text().notNull(),
  // Only shopping lists ask for these.
  quantity: real().notNull().default(1),
  /** Such as "kg". The service knows which there are. */
  unit: text(),
  /** For one unit. */
  priceSen: integer(),
  createdAt: createdAt(),
  doneAt: timestamp(),
})
const itemChecks = (
  name: string,
  t: Record<"name" | "quantity" | "unit" | "priceSen", AnySQLiteColumn>
) => [
  check(`${name}_name_length`, sql`length(trim(${t.name})) between 1 and 200`),
  check(
    `${name}_quantity_valid`,
    sql`${t.quantity} > 0 and ${t.quantity} <= 9999`
  ),
  check(
    `${name}_unit_length`,
    sql`${t.unit} is null or length(trim(${t.unit})) between 1 and 20`
  ),
  check(`${name}_price_valid`, sql`coalesce(${t.priceSen}, 0) >= 0`),
]

/** Small things to tick off, without a date or a person: those are tasks. */
export const lists = sqliteTable(
  "lists",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    ...listColumns(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    // What tenant tables reference: see the note on circles.
    unique("lists_id_circle_key").on(t.id, t.circleId),
    index("lists_circle_idx").on(t.circleId),
    index("lists_created_by_idx").on(t.createdBy),
    ...listChecks("lists", t),
  ]
)

export const listItems = sqliteTable(
  "list_items",
  {
    id: id(),
    circleId: text().notNull(),
    ...itemColumns(),
    doneBy: text().references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("list_items_list_idx").on(t.circleId, t.listId),
    index("list_items_done_by_idx").on(t.doneBy),
    foreignKey({
      columns: [t.listId, t.circleId],
      foreignColumns: [lists.id, lists.circleId],
    }).onDelete("cascade"),
    ...itemChecks("list_items", t),
  ]
)

/** A list only its owner sees. */
export const personalLists = sqliteTable(
  "personal_lists",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ...listColumns(),
  },
  (t) => [
    unique("personal_lists_id_owner_key").on(t.id, t.ownerId),
    index("personal_lists_owner_idx").on(t.ownerId),
    ...listChecks("personal_lists", t),
  ]
)

export const personalListItems = sqliteTable(
  "personal_list_items",
  {
    id: id(),
    ownerId: text().notNull(),
    ...itemColumns(),
  },
  (t) => [
    index("personal_list_items_list_idx").on(t.ownerId, t.listId),
    foreignKey({
      columns: [t.listId, t.ownerId],
      foreignColumns: [personalLists.id, personalLists.ownerId],
    }).onDelete("cascade"),
    ...itemChecks("personal_list_items", t),
  ]
)
