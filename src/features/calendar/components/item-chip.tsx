"use client"

import { COLORS } from "@/features/circles/lib/colors"
import type { CircleColor } from "@/features/circles/types/circle"
import { formatTime } from "@/features/shifts/lib/week"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

import { KINDS } from "../lib/kinds"
import type { CalendarItem, CalendarKind } from "../types/calendar"

/** By kind, or by circle with all of them. None for the reader's own things. */
export function colorOf(
  { kind, circle }: CalendarItem,
  colors?: Record<string, CircleColor>
) {
  const color = colors ? circle && colors[circle.id] : KINDS[kind].color
  return color && COLORS[color]
}

export function KindIcon({ kind }: { kind: CalendarKind }) {
  const Icon = KINDS[kind].icon
  return <Icon aria-hidden className="size-3.5 shrink-0" />
}

/** One thing in the month or week. Its details open when pressed. */
export function ItemChip({
  item,
  colors,
  onPress,
  isBlock,
  className,
  style,
}: {
  item: CalendarItem
  colors?: Record<string, CircleColor>
  onPress: (item: CalendarItem) => void
  /** As tall as it lasts: the title wraps, with the hours below it. */
  isBlock?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const time = item.startsAt && formatTime(item.startsAt)
  return (
    <Button
      variant="ghost"
      aria-label={[
        KINDS[item.kind].label,
        item.title,
        time,
        colors && (item.circle?.name ?? "milik saya"),
      ]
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
          <KindIcon kind={item.kind} />
          <span className="font-medium">{item.title}</span>
          <span className="block">
            {time}
            {item.endsAt ? ` – ${formatTime(item.endsAt)}` : null}
          </span>
        </span>
      ) : (
        <>
          <KindIcon kind={item.kind} />
          <span className="min-w-0 truncate">
            {time ? <span className="font-medium">{time} </span> : null}
            {item.title}
          </span>
        </>
      )}
    </Button>
  )
}
