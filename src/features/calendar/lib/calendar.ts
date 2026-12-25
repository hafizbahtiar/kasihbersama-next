import {
  addDays,
  formatTime,
  moveDay,
  weekdayOf,
} from "../../../shared/lib/days.ts"
import { isDay } from "../../../shared/lib/format-date.ts"
import { circlePath } from "../../circles/lib/sections.ts"
import type { Circle } from "../../circles/types/circle.ts"
import { describeRepeat, isDueOn } from "../../tasks/lib/repeat.ts"
import type { ListedTask } from "../../tasks/types/task.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"
import type {
  CalendarItem,
  CalendarKind,
  CalendarPeriod,
  CalendarRange,
  CalendarSource,
  EventRef,
  FamilyEvent,
} from "../types/calendar.ts"
import { datesOf, formatEventTime, isSpread } from "./event-time.ts"

export const CALENDAR_PATH = "/calendar"

/** Today, its month and the grid, unless the address asks for something else. */
export const parsePeriod = (
  search: {
    date?: unknown
    range?: unknown
    view?: unknown
    circle?: unknown
  },
  today: string
): CalendarPeriod => ({
  day: isDay(search.date) && search.date >= "2000" ? search.date : today,
  range: search.range === "week" ? "week" : "month",
  view: search.view === "list" ? "list" : "grid",
  circleId: typeof search.circle === "string" ? search.circle : null,
})

/** The month `day` is in, or its week from Monday. */
export function daysOf(day: string, range: CalendarRange) {
  if (range === "week") {
    const monday = addDays(day, 1 - weekdayOf(day))
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
  }
  const [year, month] = day.split("-").map(Number)
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from(
    { length: count },
    (_, index) => `${day.slice(0, 7)}-${String(index + 1).padStart(2, "0")}`
  )
}

/** Also the night before, which the first morning may be the end of. */
export function itemDays({ day, range }: CalendarPeriod) {
  const days = daysOf(day, range)
  return [addDays(days[0], -1), ...days]
}

/**
 * Where the arrows go: the first day of the next or previous month or week, or
 * today when it is in there. Undefined past the years the date fields accept.
 */
export function stepDay(
  day: string,
  range: CalendarRange,
  count: 1 | -1,
  today: string
) {
  const [first] = daysOf(day, range)
  const target =
    range === "week"
      ? addDays(first, 7 * count)
      : moveDay(first, (date) => date.setUTCMonth(date.getUTCMonth() + count))
  if (target < "2000" || target >= "2100") {
    return undefined
  }
  return daysOf(target, range).includes(today) ? today : target
}

/** Where picking a month goes: its first day, or today when it is this month. */
export function monthDay(year: number, month: number, today: string) {
  const start = `${year}-${String(month).padStart(2, "0")}`
  return today.startsWith(start) ? today : `${start}-01`
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("ms-MY", {
    ...options,
    timeZone: "UTC",
  })
  return (day: string) => formatter.format(new Date(day))
}
const formatMonth = format({ month: "long", year: "numeric" })
export const formatLongDay = format({ dateStyle: "full" })
export const formatShortDay = format({
  weekday: "short",
  day: "numeric",
  month: "short",
})

/** "Jan", for 1 to 12. */
export const MONTHS = Array.from({ length: 12 }, (_, index) =>
  format({ month: "short" })(`2000-${String(index + 1).padStart(2, "0")}-01`)
)

/** "12 Jan" */
export const formatDayMonth = format({ day: "numeric", month: "short" })
const formatFullDay = format({
  day: "numeric",
  month: "short",
  year: "numeric",
})

export const formatPeriod = (days: string[], range: CalendarRange) =>
  range === "week"
    ? `${formatDayMonth(days[0])} – ${formatFullDay(days[6])}`
    : formatMonth(days[0])

export const calendarPath = ({ day, range, view, circleId }: CalendarPeriod) =>
  `${CALENDAR_PATH}?date=${day}${range === "week" ? "&range=week" : ""}${
    view === "list" ? "&view=list" : ""
  }${circleId ? `&circle=${encodeURIComponent(circleId)}` : ""}`

const join = (...parts: (string | null | undefined | false)[]) =>
  parts.filter(Boolean).join(", ")

/** Everything on `days`, in order. Within a day, by time. */
export function buildCalendar({
  days,
  today,
  sources,
  ownVehicles = [],
  ownEvents = [],
  ownTasks = [],
  holidays = [],
}: {
  days: string[]
  today: string
  sources: CalendarSource[]
  ownVehicles?: Vehicle[]
  /** Those only the reader sees. */
  ownEvents?: FamilyEvent[]
  ownTasks?: ListedTask[]
  holidays?: CalendarItem[]
}): CalendarItem[] {
  const items = [
    ...holidays,
    ...groupEvents(sources, ownEvents).flatMap((refs) =>
      eventItems(refs, days)
    ),
    ...sources.flatMap(({ circle, vehicles, tasks }) => [
      ...vehicles.flatMap((vehicle) => vehicleItems(vehicle, circle)),
      ...taskItems(tasks, days, today, circle),
    ]),
    ...taskItems(ownTasks, days, today),
    // Last, so that it replaces the same vehicle shared with a circle.
    ...ownVehicles.flatMap((vehicle) => vehicleItems(vehicle)),
  ].filter(({ day }) => days.includes(day))
  return (
    [...new Map(items.map((item) => [item.id, item])).values()]
      // Equal ones keep the order their own feature gave them.
      .sort((a, b) => compare(sortKey(a), sortKey(b)))
  )
}

/** For a table: what happens on `days`, with each event once. */
export function listItems(items: CalendarItem[], days: string[]) {
  const seen = new Set<string>()
  return items.filter(({ day, refs }) => {
    const event = refs?.[0].event
    if (!days.includes(day) || (event && seen.has(event.id))) {
      return false
    }
    if (event) {
      seen.add(event.id)
    }
    return true
  })
}

/** How far ahead the overview looks. */
export const UPCOMING_DAYS = 30

/** The next few events of a circle, with those already going on. */
export const upcomingDays = (today: string) =>
  Array.from({ length: UPCOMING_DAYS + 1 }, (_, at) => addDays(today, at))

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const ORDER: CalendarKind[] = ["holiday", "event", "vehicle", "task"]
// Without a time it is the whole day, which comes before any time.
const sortKey = ({ day, kind, startsAt }: CalendarItem) =>
  `${day} ${startsAt ?? ""} ${ORDER.indexOf(kind)}`

const vehicleItems = (vehicle: Vehicle, circle?: Circle) =>
  [
    { day: vehicle.roadTaxOn, title: "Cukai jalan tamat" },
    { day: vehicle.insuranceOn, title: "Insurans tamat" },
    { day: vehicle.nextServiceOn, title: "Servis seterusnya" },
  ].flatMap(({ day, title }): CalendarItem[] =>
    day
      ? [
          {
            // The same in every circle it is shared with, so it shows once.
            id: `${vehicle.id} ${title}`,
            kind: "vehicle",
            day,
            title: `${title}: ${vehicle.name}`,
            note: join(vehicle.plate, `milik ${vehicle.ownerName}`),
            circle,
            href: `/vehicles/${vehicle.id}`,
          },
        ]
      : []
  )

/**
 * One person's same event in several circles is one event, also after that
 * account is gone. Once a circle changes its own, they differ and show apart.
 */
export function groupEvents(
  sources: Pick<CalendarSource, "circle" | "events">[],
  ownEvents: FamilyEvent[]
) {
  const groups = new Map<string, EventRef[]>()
  for (const { circle, events } of sources) {
    for (const event of events) {
      const { id, createdBy, ...content } = event
      const key = JSON.stringify([createdBy, content])
      const group = groups.get(key)
      if (!group) {
        groups.set(key, [{ circle, event }])
      } else if (group.some((ref) => ref.circle === circle)) {
        // Twice in one circle was meant.
        groups.set(id, [{ circle, event }])
      } else {
        group.push({ circle, event })
      }
    }
  }
  return [...groups.values(), ...ownEvents.map((event) => [{ event }])]
}

function eventItems(refs: EventRef[], days: string[]): CalendarItem[] {
  const [{ circle, event }] = refs
  return datesOf(event, days).flatMap((date) => {
    const { day, endsOn, startsAt, endsAt, title, place, repeat } = date
    const id = repeat ? `${event.id} ${day}` : event.id
    const item = {
      id,
      kind: "event" as const,
      day,
      startsOn: day,
      title,
      note: join(
        formatEventTime(date) ?? "Sepanjang hari",
        place,
        repeat && "setiap tahun"
      ),
      circle,
      // As it was saved, which is what the form changes.
      refs,
    }
    return isSpread(date)
      ? // On each of its days, as a whole day.
        days
          .filter((on) => on >= day && on <= (endsOn ?? day))
          .map((on) => ({ ...item, id: `${id} ${on}`, day: on }))
      : [
          {
            ...item,
            startsAt: startsAt ?? undefined,
            endsAt: endsAt ?? undefined,
          },
        ]
  })
}

/** Whose it is: its circles, or the reader's own. */
export const ownerLabel = ({ kind, refs, circle }: CalendarItem) =>
  kind === "holiday"
    ? "Malaysia"
    : refs && circle
      ? refs.map((ref) => ref.circle?.name).join(", ")
      : (circle?.name ?? (kind === "vehicle" ? "Milik saya" : "Saya sahaja"))

/** Without a circle, those only the reader sees. */
const taskItems = (
  tasks: ListedTask[],
  days: string[],
  today: string,
  circle?: Circle
): CalendarItem[] =>
  tasks
    .filter((task) => task.status !== "done")
    .flatMap((task) =>
      days
        .filter((day) => isDueOn(task, day, today))
        .map((day) => ({
          id: `${task.id} ${day}`,
          kind: "task" as const,
          day,
          startsAt: task.dueAt ?? undefined,
          title: task.title,
          note: join(
            // The later dates of one that repeats are not.
            task.status === "late" && day === task.dueOn && "Lewat",
            task.dueAt && formatTime(task.dueAt),
            describeRepeat(task),
            circle && `untuk ${task.personName ?? "seluruh keluarga"}`,
            circle &&
              (task.assigneeName
                ? `dibuat oleh ${task.assigneeName}`
                : "belum ada orang")
          ),
          circle,
          href: circle ? circlePath(circle.id, "tasks") : "/home?tab=tasks",
        }))
    )
