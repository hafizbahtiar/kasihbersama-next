import { sql } from "drizzle-orm"
import {
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circleMembers, circles, persons } from "./circle.ts"
import { createdAt, id } from "./columns.ts"

/** A turn at some duty, the same every week. */
export const shifts = sqliteTable(
  "shifts",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    title: text().notNull(),
    /** Who it is for. Null for the whole family. */
    personId: text(),
    /** 1 is Monday, 7 is Sunday: the day it starts. */
    weekday: integer().notNull(),
    /** `HH:MM` in Malaysia. Ends the next day if `endsAt` is not later. */
    startsAt: text().notNull(),
    endsAt: text().notNull(),
    /** Who does it. Clear it before they leave the circle. */
    assigneeId: text(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("shifts_person_idx").on(t.personId),
    index("shifts_assignee_idx").on(t.circleId, t.assigneeId),
    index("shifts_created_by_idx").on(t.createdBy),
    foreignKey({
      columns: [t.personId, t.circleId],
      foreignColumns: [persons.id, persons.circleId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.circleId, t.assigneeId],
      foreignColumns: [circleMembers.circleId, circleMembers.userId],
    }),
    check(
      "shifts_title_length",
      sql`length(trim(${t.title})) between 1 and 100`
    ),
    check("shifts_weekday_valid", sql`${t.weekday} between 1 and 7`),
    check(
      "shifts_starts_at_time",
      sql`${t.startsAt} is strftime('%H:%M', ${t.startsAt})`
    ),
    check(
      "shifts_ends_at_time",
      sql`${t.endsAt} is strftime('%H:%M', ${t.endsAt})`
    ),
  ]
)
