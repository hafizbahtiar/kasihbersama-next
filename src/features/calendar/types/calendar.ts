import type { Circle } from "../../circles/types/circle.ts"
import type { Shift } from "../../shifts/types/shift.ts"
import type { ListedTask } from "../../tasks/types/task.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"

export type FamilyEvent = {
  id: string
  title: string
  /** `YYYY-MM-DD` in Malaysia. */
  day: string
  /** `HH:MM`. Null for the whole day. */
  startsAt: string | null
  place: string | null
  createdBy: string | null
}

/** What the form fills in. */
export type FamilyEventInput = Omit<FamilyEvent, "id" | "createdBy">

export type CalendarKind = "event" | "vehicle" | "task" | "shift"

/** One thing on one day, whichever feature it comes from. */
export type CalendarItem = {
  id: string
  kind: CalendarKind
  day: string
  title: string
  /** When, where and who. */
  note: string
  /** Undefined for the reader's own vehicle, which no circle needs to share. */
  circle?: Circle
  /** Set for an event, which is changed here. */
  event?: FamilyEvent
  /** Set for the rest, which are changed on their own page. */
  href?: string
}

/** What one circle puts in a calendar. */
export type CalendarSource = {
  circle: Circle
  events: FamilyEvent[]
  vehicles: Vehicle[]
  tasks: ListedTask[]
  shifts: Shift[]
}

/** The list is a month long too. */
export type CalendarView = "month" | "week" | "list"
