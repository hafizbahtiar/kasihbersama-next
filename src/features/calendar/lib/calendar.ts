import { isDay } from "../../../shared/lib/format-date.ts"
import { circlePath } from "../../circles/lib/sections.ts"
import type { Circle } from "../../circles/types/circle.ts"
import { formatHours, formatTime } from "../../shifts/lib/week.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"
import type {
  CalendarItem,
  CalendarKind,
  CalendarSource,
  CalendarView,
} from "../types/calendar.ts"

/** The day asked for in the address, or today. */
export const parseDate = (value: unknown, today: string) =>
  isDay(value) && value >= "2000" ? value : today

export const parseView = (value: unknown): CalendarView =>
  value === "week" || value === "list" ? value : "month"

function moveDay(day: string, change: (date: Date) => void) {
  const date = new Date(day)
  change(date)
  return date.toISOString().slice(0, 10)
}
const addDays = (day: string, count: number) =>
  moveDay(day, (date) => date.setUTCDate(date.getUTCDate() + count))

/** The month `day` is in, or its week from Monday. */
export function daysOf(day: string, view: CalendarView) {
  if (view === "week") {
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

/**
 * Where the arrows go: the first day of the next or previous month or week, or
 * today when it is in there. Undefined past the years the date fields accept.
 */
export function stepDay(
  day: string,
  view: CalendarView,
  count: 1 | -1,
  today: string
) {
  const [first] = daysOf(day, view)
  const target =
    view === "week"
      ? addDays(first, 7 * count)
      : moveDay(first, (date) => date.setUTCMonth(date.getUTCMonth() + count))
  if (target < "2000" || target >= "2100") {
    return undefined
  }
  return daysOf(target, view).includes(today) ? today : target
}

/** 1 is Monday, 7 is Sunday. */
export const weekdayOf = (day: string) => new Date(day).getUTCDay() || 7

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

const formatDayMonth = format({ day: "numeric", month: "short" })
const formatFullDay = format({
  day: "numeric",
  month: "short",
  year: "numeric",
})

export const formatPeriod = (days: string[], view: CalendarView) =>
  view === "week"
    ? `${formatDayMonth(days[0])} – ${formatFullDay(days[6])}`
    : formatMonth(days[0])

/** `base` is the calendar of one circle, or of all. */
export const calendarPath = (base: string, day: string, view: CalendarView) =>
  `${base}?date=${day}${view === "month" ? "" : `&view=${view}`}`

const join = (...parts: (string | null | undefined | false)[]) =>
  parts.filter(Boolean).join(", ")

/** Everything on `days`, in order. Within a day, events come first. */
export function buildCalendar({
  days,
  today,
  sources,
  ownVehicles = [],
}: {
  days: string[]
  today: string
  sources: CalendarSource[]
  ownVehicles?: Vehicle[]
}): CalendarItem[] {
  const items = [
    ...sources.flatMap((source) => sourceItems(source, days, today)),
    // Last, so that it replaces the same vehicle shared with a circle.
    ...ownVehicles.flatMap((vehicle) => vehicleItems(vehicle)),
  ].filter(({ day }) => days.includes(day))
  return (
    [...new Map(items.map((item) => [item.id, item])).values()]
      // Equal ones keep the order their own feature gave them.
      .sort((a, b) => compare(sortKey(a), sortKey(b)))
  )
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const ORDER: CalendarKind[] = ["event", "vehicle", "task", "shift"]
// Without a time it is the whole day, which comes before any time.
const sortKey = ({ day, kind, event }: CalendarItem) =>
  `${day} ${ORDER.indexOf(kind)} ${event?.startsAt ?? ""}`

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

function sourceItems(
  { circle, events, vehicles, tasks, shifts }: CalendarSource,
  days: string[],
  today: string
): CalendarItem[] {
  return [
    ...events.map((event) => ({
      id: event.id,
      kind: "event" as const,
      day: event.day,
      title: event.title,
      note: join(
        event.startsAt ? formatTime(event.startsAt) : "Sepanjang hari",
        event.place
      ),
      circle,
      event,
    })),
    ...vehicles.flatMap((vehicle) => vehicleItems(vehicle, circle)),
    ...tasks.flatMap((task) =>
      task.dueOn && task.status !== "done"
        ? [
            {
              id: task.id,
              kind: "task" as const,
              day: task.dueOn,
              title: task.title,
              note: join(
                task.status === "late" && "Lewat",
                `untuk ${task.personName ?? "seluruh keluarga"}`,
                task.assigneeName
                  ? `dibuat oleh ${task.assigneeName}`
                  : "belum ada orang"
              ),
              circle,
              href: circlePath(circle.id, "tasks"),
            },
          ]
        : []
    ),
    // The rota is today's: it does not tell who did it in the past.
    ...days
      .filter((day) => day >= today)
      .flatMap((day) =>
        shifts
          .filter((shift) => shift.weekday === weekdayOf(day))
          .map((shift) => ({
            id: `${shift.id} ${day}`,
            kind: "shift" as const,
            day,
            title: `Jaga ${shift.personName}`,
            note: join(
              formatHours(shift),
              shift.assigneeName ?? "belum ada orang"
            ),
            circle,
            href: circlePath(circle.id, "shifts"),
          }))
      ),
  ]
}
