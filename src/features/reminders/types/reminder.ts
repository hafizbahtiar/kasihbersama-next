import type { CalendarKind } from "../../calendar/types/calendar.ts"
import type { CircleColor } from "../../circles/types/circle.ts"

export type ReminderGroup = "late" | "today" | "soon"

export type Reminder = {
  id: string
  group: ReminderGroup
  kind: Exclude<CalendarKind, "holiday">
  title: string
  /** Its circles, or whose it is. */
  place: string
  /** Of the first circle. Undefined for the reader's own. */
  color?: CircleColor
  /** Short, such as "Esok". Empty when the group says it all. */
  when: string
  /** About how much, for a bill. */
  amount?: string
  href: string
}
