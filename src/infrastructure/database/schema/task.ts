import { sql } from "drizzle-orm"
import {
  type AnySQLiteColumn,
  check,
  foreignKey,
  index,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circleMembers, circles, persons } from "./circle.ts"
import { createdAt, id, timestamp } from "./columns.ts"

/** When it is due, the same for a circle's and a person's own. */
const whenColumns = () => ({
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
})
type WhenColumns = Record<
  "title" | keyof ReturnType<typeof whenColumns>,
  AnySQLiteColumn
>
const taskChecks = (name: string, t: WhenColumns) => [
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
    ...whenColumns(),
    /** Who will do it. Clear it before they leave the circle. */
    assigneeId: text(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    completedAt: timestamp(),
    completedBy: text().references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("tasks_circle_idx").on(t.circleId, t.completedAt),
    index("tasks_person_idx").on(t.personId),
    index("tasks_assignee_idx").on(t.circleId, t.assigneeId),
    index("tasks_created_by_idx").on(t.createdBy),
    index("tasks_completed_by_idx").on(t.completedBy),
    foreignKey({
      columns: [t.personId, t.circleId],
      foreignColumns: [persons.id, persons.circleId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.circleId, t.assigneeId],
      foreignColumns: [circleMembers.circleId, circleMembers.userId],
    }),
    ...taskChecks("tasks", t),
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
    ...whenColumns(),
    createdAt: createdAt(),
    completedAt: timestamp(),
  },
  (t) => [
    index("personal_tasks_owner_idx").on(t.ownerId, t.completedAt),
    ...taskChecks("personal_tasks", t),
  ]
)
