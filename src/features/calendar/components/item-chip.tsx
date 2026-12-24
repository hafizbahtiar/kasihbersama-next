"use client"

import { COLORS } from "@/features/circles/lib/colors"
import type { CircleColor } from "@/features/circles/types/circle"
import { formatTime } from "@/shared/lib/days"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

import { ownerLabel } from "../lib/calendar"
import { typeOf } from "../lib/kinds"
import type { CalendarItem } from "../types/calendar"

const HOLIDAY = {
  dot: "bg-destructive",
  chip: "bg-transparent text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20",
}

/** That of its circle. None for the reader's own things. */
export function colorOf(
  { kind, circle, isWorkday }: CalendarItem,
  colors: Record<string, CircleColor>
) {
  if (kind === "holiday") {
    return isWorkday ? undefined : HOLIDAY
  }
  const color = circle && colors[circle.id]
  return color && COLORS[color]
}

export function TypeIcon({ item }: { item: CalendarItem }) {
  const Icon = typeOf(item).icon
  return <Icon aria-hidden className="size-3.5 shrink-0" />
}

/** One thing in the month or week. Its details open when pressed. */
export function ItemChip({
  item,
  colors,
  onPress,
  isBlock,
  isRest,
  className,
  style,
}: {
  item: CalendarItem
  colors: Record<string, CircleColor>
  onPress: (item: CalendarItem) => void
  /** As tall as it lasts: the title wraps, with the hours below it. */
  isBlock?: boolean
  /** On the morning after it began. */
  isRest?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const time =
    isRest && item.endsAt
      ? `hingga ${formatTime(item.endsAt)}`
      : item.startsAt && formatTime(item.startsAt)
  return (
    <Button
      variant="ghost"
      aria-label={[typeOf(item).label, item.title, time, ownerLabel(item)]
        .filter(Boolean)
        .join(", ")}
      onPress={() => onPress(item)}
      style={style}
      className={cn(
        "h-auto min-w-0 justify-start gap-1 rounded-sm px-1.5 py-0.5 text-left text-xs font-normal",
        colorOf(item, colors)?.chip ?? "bg-muted hover:bg-muted-foreground/20",
        className
      )}
    >
      {isBlock ? (
        <span className="min-w-0 wrap-break-word whitespace-normal [&_svg]:mr-1 [&_svg]:inline">
          <TypeIcon item={item} />
          <span className="font-medium">{item.title}</span>
          <span className="block">
            {time}
            {item.endsAt && !isRest ? ` – ${formatTime(item.endsAt)}` : null}
          </span>
        </span>
      ) : (
        <>
          <TypeIcon item={item} />
          <span className="min-w-0 truncate">
            {time ? <span className="font-medium">{time} </span> : null}
            {item.title}
          </span>
        </>
      )}
    </Button>
  )
}
