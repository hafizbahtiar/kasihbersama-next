import type { Circle } from "../../circles/types/circle.ts"
import type {
  EVENT_LABELS,
  EVENT_REPEATS,
} from "../../../infrastructure/database/schema/index.ts"
import type { ListedTask } from "../../tasks/types/task.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"

export type EventLabel = (typeof EVENT_LABELS)[number]

export type FamilyEvent = {
  id: string
  title: string
  /** `YYYY-MM-DD` in Malaysia. */
  day: string
  /** `HH:MM`. Null for the whole day. */
  startsAt: string | null
  /** The last day. Null when it is over the same day. */
  endsOn: string | null
  /** On the last day. Only with `startsAt`. */
  endsAt: string | null
  place: string | null
  label: EventLabel | null
  notes: string | null
  /** The same date every year, from `day` on. Null for once. */
  repeat: (typeof EVENT_REPEATS)[number] | null
  createdBy: string | null
}

/** What the form fills in. */
export type FamilyEventInput = Omit<FamilyEvent, "id" | "createdBy">

/** `circle` is undefined for one only its owner sees. */
export type EventRef = { circle?: Circle; event: FamilyEvent }
/** What names it to the server. */
export type EventId = { circleId: string | null; eventId: string }

export type CalendarKind = "holiday" | "event" | "vehicle" | "task"

/** One thing on one day, whichever feature it comes from. */
export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  /** `HH:MM`. Undefined for the whole day. */
  startsAt?: string
  /** Undefined when not known. Not after `startsAt` means the next morning. */
  endsAt?: string
  title: string
  /** When, where and who. */
  note: string
  /** Set for a festival that is no day off where they are. */
  isWorkday?: boolean
  /** The first day of an event, which may be before `day`. */
  startsOn?: string
  /** Undefined for a holiday and the reader's own. The first, for an event in several. */
  circle?: Circle
  /** Set for an event, which is changed here: one for each circle it is in. */
  refs?: EventRef[]
  /** Set for the rest, which are changed on their own page. */
  href?: string
}

/** What one circle puts in a calendar. */
export type CalendarSource = {
  circle: Circle
  events: FamilyEvent[]
  vehicles: Vehicle[]
  tasks: ListedTask[]
}

export type CalendarRange = "month" | "week"
/** What the address asks for. */
export type CalendarPeriod = {
  day: string
  range: CalendarRange
  view: "grid" | "list"
  /** Only what is in this circle. Null for everything. */
  circleId: string | null
}
