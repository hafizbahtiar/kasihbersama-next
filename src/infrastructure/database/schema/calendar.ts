import { sql } from "drizzle-orm"
import { check, index, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circles } from "./circle.ts"
import { createdAt, id } from "./columns.ts"

/** A family event. Tasks, shifts and vehicle dates stay in their own tables. */
export const calendarEvents = sqliteTable(
  "calendar_events",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    title: text().notNull(),
    /** A day in Malaysia as `YYYY-MM-DD`, not a moment. */
    day: text().notNull(),
    /** `HH:MM` there. Null for the whole day. */
    startsAt: text(),
    place: text(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("calendar_events_circle_idx").on(t.circleId, t.day),
    index("calendar_events_created_by_idx").on(t.createdBy),
    check(
      "calendar_events_title_length",
      sql`length(trim(${t.title})) between 1 and 200`
    ),
    check("calendar_events_day_date", sql`${t.day} is date(${t.day})`),
    check(
      "calendar_events_starts_at_time",
      sql`${t.startsAt} is null or ${t.startsAt} is strftime('%H:%M', ${t.startsAt})`
    ),
    check(
      "calendar_events_place_length",
      sql`length(trim(${t.place})) between 1 and 200`
    ),
  ]
)
