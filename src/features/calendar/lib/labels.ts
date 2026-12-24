import {
  CakeIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  LuggageIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react"

import type { EventLabel } from "../types/calendar"

export const LABELS: Record<EventLabel, { label: string; icon: LucideIcon }> = {
  gathering: { label: "Majlis dan kenduri", icon: UsersRoundIcon },
  birthday: { label: "Hari jadi", icon: CakeIcon },
  health: { label: "Kesihatan", icon: HeartPulseIcon },
  school: { label: "Sekolah", icon: GraduationCapIcon },
  work: { label: "Kerja", icon: BriefcaseIcon },
  travel: { label: "Perjalanan", icon: LuggageIcon },
}
