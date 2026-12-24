import {
  CalendarDaysIcon,
  CarIcon,
  HeartHandshakeIcon,
  ListChecksIcon,
  type LucideIcon,
} from "lucide-react"

import type { CircleColor } from "@/features/circles/types/circle"

import type { CalendarKind } from "../types/calendar"

/** The colour is for one circle's calendar. With them all, circles have it. */
export const KINDS: Record<
  CalendarKind,
  { label: string; icon: LucideIcon; color: CircleColor }
> = {
  event: { label: "Acara", icon: CalendarDaysIcon, color: "teal" },
  vehicle: { label: "Kenderaan", icon: CarIcon, color: "orange" },
  task: { label: "Tugasan", icon: ListChecksIcon, color: "blue" },
  shift: { label: "Giliran", icon: HeartHandshakeIcon, color: "pink" },
}
