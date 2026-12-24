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
    /** The last day. Null when it is over the same day. */
    endsOn: text(),
    /** `HH:MM` on the last day. */
    endsAt: text(),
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
      "calendar_events_ends_on_date",
      sql`${t.endsOn} is null or (${t.endsOn} is date(${t.endsOn}) and ${t.endsOn} > ${t.day})`
    ),
    check(
      "calendar_events_ends_at_time",
      sql`${t.endsAt} is null or (${t.endsAt} is strftime('%H:%M', ${t.endsAt})
        and ${t.startsAt} is not null
        and (${t.endsOn} is not null or ${t.endsAt} > ${t.startsAt}))`
    ),
    check(
      "calendar_events_place_length",
      sql`length(trim(${t.place})) between 1 and 200`
    ),
  ]
)
