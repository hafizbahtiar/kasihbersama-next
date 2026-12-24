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
  ]
)
