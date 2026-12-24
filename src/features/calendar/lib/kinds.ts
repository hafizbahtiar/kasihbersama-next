import {
  CalendarDaysIcon,
  CarIcon,
  FlagIcon,
  ListChecksIcon,
  RepeatIcon,
  type LucideIcon,
} from "lucide-react"

import type { CalendarItem, CalendarKind } from "../types/calendar"
import { LABELS } from "./labels"

export const KINDS: Record<CalendarKind, { label: string; icon: LucideIcon }> =
  {
    holiday: { label: "Cuti umum", icon: FlagIcon },
    event: { label: "Acara", icon: CalendarDaysIcon },
    vehicle: { label: "Kenderaan", icon: CarIcon },
    task: { label: "Tugasan", icon: ListChecksIcon },
    shift: { label: "Giliran", icon: RepeatIcon },
  }

/** Its label where it has one, otherwise where it comes from. */
export function typeOf({ kind, refs, isWorkday }: CalendarItem) {
  if (isWorkday) {
    return { label: "Hari perayaan", icon: FlagIcon }
  }
  const label = refs?.[0].event.label
  return label ? LABELS[label] : KINDS[kind]
}
