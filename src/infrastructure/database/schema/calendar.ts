import { sql, type SQLWrapper } from "drizzle-orm"
import { check, index, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { circles } from "./circle.ts"
import { createdAt, id, isOneOf } from "./columns.ts"

export const EVENT_LABELS = [
  "gathering",
  "birthday",
  "health",
  "school",
  "work",
  "travel",
] as const

export const EVENT_REPEATS = ["yearly"] as const

const eventColumns = () => ({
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
  label: text({ enum: EVENT_LABELS }),
  notes: text(),
  /** On the same date every year, from `day` on. Null for once. */
  repeat: text({ enum: EVENT_REPEATS }),
})

const eventChecks = (
  table: string,
  t: Record<keyof ReturnType<typeof eventColumns>, SQLWrapper>
) => [
  check(
    `${table}_title_length`,
    sql`length(trim(${t.title})) between 1 and 200`
  ),
  check(`${table}_day_date`, sql`${t.day} is date(${t.day})`),
  check(
    `${table}_starts_at_time`,
    sql`${t.startsAt} is null or ${t.startsAt} is strftime('%H:%M', ${t.startsAt})`
  ),
  check(
    `${table}_ends_on_date`,
    sql`${t.endsOn} is null or (${t.endsOn} is date(${t.endsOn}) and ${t.endsOn} > ${t.day})`
  ),
  check(
    `${table}_ends_at_time`,
    sql`${t.endsAt} is null or (${t.endsAt} is strftime('%H:%M', ${t.endsAt})
        and ${t.startsAt} is not null
        and (${t.endsOn} is not null or ${t.endsAt} > ${t.startsAt}))`
  ),
  check(
    `${table}_place_length`,
    sql`length(trim(${t.place})) between 1 and 200`
  ),
  check(`${table}_label_valid`, isOneOf(t.label, EVENT_LABELS)),
  check(
    `${table}_notes_length`,
    sql`length(trim(${t.notes})) between 1 and 1000`
  ),
  check(`${table}_repeat_valid`, isOneOf(t.repeat, EVENT_REPEATS)),
  // Over before it comes again.
  check(
    `${table}_repeat_apart`,
    sql`${t.repeat} is null or ${t.endsOn} is null or ${t.endsOn} < date(${t.day}, '+1 year', '-1 day')`
  ),
]

/** A family event. Tasks and vehicle dates stay in their own tables. */
export const calendarEvents = sqliteTable(
  "calendar_events",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    ...eventColumns(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("calendar_events_circle_idx").on(t.circleId, t.day),
    index("calendar_events_created_by_idx").on(t.createdBy),
    ...eventChecks("calendar_events", t),
  ]
)

/** Seen by its owner alone, in no circle: see `personal.ts`. */
export const personalEvents = sqliteTable(
  "personal_events",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ...eventColumns(),
    createdAt: createdAt(),
  },
  (t) => [
    index("personal_events_owner_idx").on(t.ownerId, t.day),
    ...eventChecks("personal_events", t),
  ]
)
