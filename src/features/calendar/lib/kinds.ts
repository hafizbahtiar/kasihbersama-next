import type { CalendarKind } from "../types/calendar"

/** The dot stands beside its name wherever it appears. */
export const KINDS: Record<CalendarKind, { label: string; dot: string }> = {
  event: { label: "Acara", dot: "bg-primary" },
  vehicle: { label: "Kenderaan", dot: "bg-amber-500" },
  task: { label: "Tugasan", dot: "bg-sky-500" },
  shift: { label: "Giliran", dot: "bg-fuchsia-500" },
}
