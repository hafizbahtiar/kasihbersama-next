import { sql } from "drizzle-orm"
import {
  check,
  foreignKey,
  index,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circleMembers, circles, persons } from "./circle.ts"
import { createdAt, id, timestamp } from "./columns.ts"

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
    check(
      "tasks_title_length",
      sql`length(trim(${t.title})) between 1 and 200`
    ),
    check(
      "tasks_due_on_date",
      sql`${t.dueOn} is null or ${t.dueOn} is date(${t.dueOn})`
    ),
    check(
      "tasks_due_at_time",
      sql`${t.dueAt} is null or (${t.dueOn} is not null and ${t.dueAt} is strftime('%H:%M', ${t.dueAt}))`
    ),
    check(
      "tasks_repeat_valid",
      sql`${t.repeat} is null or (${t.repeat} in ('weekly', 'monthly', 'yearly') and ${t.dueOn} is not null)`
    ),
    check(
      "tasks_weekdays_valid",
      sql`(${t.repeat} is 'weekly') = (${t.weekdays} is not null) and (${t.weekdays} is null or (length(${t.weekdays}) between 1 and 7 and ${t.weekdays} not glob '*[^1-7]*'))`
    ),
    check(
      "tasks_repeat_from_date",
      sql`(${t.repeat} is null) = (${t.repeatFrom} is null) and (${t.repeatFrom} is null or ${t.repeatFrom} is date(${t.repeatFrom}))`
    ),
  ]
)
