import { type SQL, sql } from "drizzle-orm"
import {
  type AnySQLiteColumn,
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circleMembers, circles, persons } from "./circle.ts"
import { createdAt, id, isOneOf, timestamp } from "./columns.ts"
import { taxProfiles } from "./personal.ts"

const CATEGORIES = [
  "electricity",
  "water",
  "internet",
  "housing",
  "insurance",
  "fees",
  "other_bill",
  "groceries",
  "dining",
  "transport",
  "health",
  "children",
  "other",
] as const
/** Only for what one spends on one's own business. */
const BUSINESS_CATEGORIES = [
  "stock",
  "packaging",
  "delivery",
  "advertising",
  "premises",
  "equipment",
  "utilities",
  "other_business",
] as const

/** When it is due and what it costs, for a circle's and a person's own. */
const sharedColumns = () => ({
  /** A day in Malaysia as `YYYY-MM-DD`, not a moment. */
  dueOn: text(),
  /** `HH:MM` in Malaysia. */
  dueAt: text(),
  /** Null for once. Done, it moves to its next date and leaves a done copy. */
  repeat: text({ enum: ["weekly", "monthly", "yearly"] }),
  /** Only for weekly: "135" is Monday, Wednesday and Friday. */
  weekdays: text(),
  /** The date chosen. After 28 February, the 31st is still the 31st. */
  repeatFrom: text(),
  /** Something to pay. Done, it is a payment, and is kept for good. */
  isBill: integer({ mode: "boolean" }).notNull().default(false),
  /** A guess until it is paid, then what was paid. */
  amountSen: integer(),
  /** The day it was paid. */
  paidOn: text(),
  /** What a bill is for. */
  category: text({ enum: [...CATEGORIES, ...BUSINESS_CATEGORIES] }),
  /** Money spent without a bill first. Not a task to anyone: paid from the start. */
  isReceipt: integer({ mode: "boolean" }).notNull().default(false),
  /** The picture of the receipt: see `ReceiptPhotos` for where it is. */
  photoId: text(),
  /** Read and saved only as a whole, with the receipt it is on. */
  items: text({ mode: "json" }).$type<
    {
      name: string
      quantity: number
      priceSen: number | null
      /** LHDN's classification. */
      code?: string
    }[]
  >(),
  /** What an e-invoice of LHDN holds besides, in its codes. As `items`. */
  details: text({ mode: "json" }).$type<{
    sellerName: string | null
    sellerTin: string | null
    sellerRegNo: string | null
    sellerSstNo: string | null
    number: string | null
    time: string | null
    paidWith: string | null
    discountSen: number | null
    serviceChargeSen: number | null
    taxes:
      | { type: string | null; rate: number | null; amountSen: number | null }[]
      | null
    roundingSen: number | null
    eInvoice: { id: string; key: string } | null
    eInvoiceStep?: "wanted" | "asked" | "received" | null
    eInvoiceAt?: string | null
  }>(),
})
type SharedColumns = Record<
  "title" | "completedAt" | keyof ReturnType<typeof sharedColumns>,
  AnySQLiteColumn
>
const taskChecks = (name: string, t: SharedColumns, isKnownCategory: SQL) => [
  check(
    `${name}_title_length`,
    sql`length(trim(${t.title})) between 1 and 200`
  ),
  check(
    `${name}_due_on_date`,
    sql`${t.dueOn} is null or ${t.dueOn} is date(${t.dueOn})`
  ),
  check(
    `${name}_due_at_time`,
    sql`${t.dueAt} is null or (${t.dueOn} is not null and ${t.dueAt} is strftime('%H:%M', ${t.dueAt}))`
  ),
  check(
    `${name}_repeat_valid`,
    sql`${t.repeat} is null or (${t.repeat} in ('weekly', 'monthly', 'yearly') and ${t.dueOn} is not null)`
  ),
  check(
    `${name}_weekdays_valid`,
    sql`(${t.repeat} is 'weekly') = (${t.weekdays} is not null) and (${t.weekdays} is null or (length(${t.weekdays}) between 1 and 7 and ${t.weekdays} not glob '*[^1-7]*'))`
  ),
  check(
    `${name}_repeat_from_date`,
    sql`(${t.repeat} is null) = (${t.repeatFrom} is null) and (${t.repeatFrom} is null or ${t.repeatFrom} is date(${t.repeatFrom}))`
  ),
  check(
    `${name}_bill_valid`,
    sql`${t.isBill} in (0, 1) and (${t.isBill} = 0 or ${t.dueOn} is not null) and (${t.amountSen} is null or (${t.isBill} = 1 and ${t.amountSen} between 1 and 99999999))`
  ),
  check(
    `${name}_paid_valid`,
    sql`(${t.isBill} = 1 and ${t.completedAt} is not null) = (${t.paidOn} is not null) and (${t.paidOn} is null or (${t.amountSen} is not null and ${t.paidOn} is date(${t.paidOn})))`
  ),
  check(
    `${name}_category_valid`,
    sql`(${t.isBill} = 1) = (${t.category} is not null) and ${isKnownCategory}`
  ),
  check(
    `${name}_receipt_valid`,
    sql`${t.isReceipt} in (0, 1) and (${t.isReceipt} = 0 or (${t.paidOn} is not null and ${t.repeat} is null))`
  ),
  check(
    `${name}_photo_paid`,
    sql`${t.photoId} is null or ${t.paidOn} is not null`
  ),
  check(
    `${name}_items_valid`,
    sql`${t.items} is null or (${t.isReceipt} = 1 and json_valid(${t.items}))`
  ),
  check(
    `${name}_details_valid`,
    sql`${t.details} is null or (${t.isReceipt} = 1 and json_valid(${t.details}))`
  ),
]

/** Something to do, for one person or for the whole family. */
export const tasks = sqliteTable(
  "tasks",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    /** Null for the whole family. */
    personId: text(),
    title: text().notNull(),
    ...sharedColumns(),
    /** Who will do it. Clear it before they leave the circle. */
    assigneeId: text(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    completedAt: timestamp(),
    completedBy: text().references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("tasks_circle_idx").on(t.circleId, t.completedAt),
    index("tasks_paid_idx").on(t.circleId, t.paidOn),
    index("tasks_person_idx").on(t.personId),
    index("tasks_assignee_idx").on(t.circleId, t.assigneeId),
    index("tasks_created_by_idx").on(t.createdBy),
    index("tasks_completed_by_idx").on(t.completedBy),
    uniqueIndex("tasks_photo_id_key").on(t.photoId),
    foreignKey({
      columns: [t.personId, t.circleId],
      foreignColumns: [persons.id, persons.circleId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.circleId, t.assigneeId],
      foreignColumns: [circleMembers.circleId, circleMembers.userId],
    }),
    ...taskChecks("tasks", t, isOneOf(t.category, CATEGORIES)),
  ]
)

/** Something to do that only its owner sees. */
export const personalTasks = sqliteTable(
  "personal_tasks",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text().notNull(),
    ...sharedColumns(),
    createdAt: createdAt(),
    completedAt: timestamp(),
    /** The owner's own business this was spent on. Null for themself. */
    businessId: text(),
  },
  (t) => [
    index("personal_tasks_owner_idx").on(t.ownerId, t.completedAt),
    index("personal_tasks_paid_idx").on(t.ownerId, t.paidOn),
    uniqueIndex("personal_tasks_photo_id_key").on(t.photoId),
    foreignKey({
      columns: [t.businessId, t.ownerId],
      foreignColumns: [taxProfiles.id, taxProfiles.userId],
    }),
    index("personal_tasks_business_idx").on(t.businessId),
    ...taskChecks(
      "personal_tasks",
      t,
      // Apart, or a household total would hold what a business spent.
      sql`case when ${t.businessId} is null then ${isOneOf(t.category, CATEGORIES)} else ${isOneOf(t.category, BUSINESS_CATEGORIES)} end`
    ),
    check(
      "personal_tasks_business_bill",
      sql`${t.businessId} is null or ${t.isBill} = 1`
    ),
  ]
)
