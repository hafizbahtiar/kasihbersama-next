import { cn } from "@/shared/lib/utils"

import { KINDS } from "../lib/kinds"
import type { CalendarKind } from "../types/calendar"

export function KindDot({ kind }: { kind: CalendarKind }) {
  return (
    <span
      aria-hidden
      className={cn("size-1.5 shrink-0 rounded-full", KINDS[kind].dot)}
    />
  )
}
