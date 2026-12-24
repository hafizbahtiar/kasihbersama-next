"use client"

import { WEEKDAYS } from "@/features/shifts/lib/week"
import type { CircleColor } from "@/features/circles/types/circle"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

import { formatLongDay, weekdayOf } from "../lib/calendar"
import type { CalendarItem } from "../types/calendar"
import { colorOf, ItemChip } from "./item-chip"

/** What fits in one day. Pressing the day shows them all. */
const SHOWN = 3

export function MonthGrid({
  days,
  today,
  items,
  colors,
  onDay,
  onItem,
}: {
  days: string[]
  today: string
  items: CalendarItem[]
  colors: Record<string, CircleColor>
  onDay: (day: string) => void
  onItem: (item: CalendarItem) => void
}) {
  const blanks = (count: number) =>
    Array.from({ length: count }, (_, index) => (
      <div key={index} className="bg-muted/60" />
    ))

  return (
    <div className="@container">
      {/* The lines between the days are the background showing through. */}
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border bg-border">
        {WEEKDAYS.map(({ weekday, name }) => (
          <div
            key={weekday}
            aria-hidden
            className="bg-card py-2 text-center text-xs text-muted-foreground"
          >
            <span className="@3xl:hidden">{name.slice(0, 3)}</span>
            <span className="hidden @3xl:inline">{name}</span>
          </div>
        ))}
        {blanks(weekdayOf(days[0]) - 1)}
        {days.map((day) => {
          const own = items.filter((item) => item.day === day)
          return (
            <div
              key={day}
              className="relative flex min-h-14 min-w-0 flex-col gap-1 bg-card p-1 @3xl:min-h-32"
            >
              <Button
                variant="ghost"
                aria-label={dayLabel(day, today, own.length)}
                onPress={() => onDay(day)}
                className="absolute inset-0 size-full rounded-none focus-visible:ring-inset"
              />
              <DayNumber day={day} today={today} items={own} />
              <span className="pointer-events-none relative flex flex-wrap justify-center gap-1 @3xl:hidden">
                {own.slice(0, SHOWN).map((item) => (
                  <span
                    key={item.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      colorOf(item, colors)?.dot ?? "bg-muted-foreground"
                    )}
                  />
                ))}
              </span>
              <span className="pointer-events-none relative hidden min-w-0 flex-col gap-0.5 @3xl:flex">
                {own.slice(0, SHOWN).map((item) => (
                  <ItemChip
                    key={item.id}
                    item={item}
                    colors={colors}
                    onPress={onItem}
                    className="pointer-events-auto"
                  />
                ))}
                {own.length > SHOWN ? (
                  <span className="px-1.5 text-xs text-muted-foreground">
                    +{own.length - SHOWN} lagi
                  </span>
                ) : null}
              </span>
            </div>
          )
        })}
        {blanks(7 - weekdayOf(days[days.length - 1]))}
      </div>
    </div>
  )
}

export const dayLabel = (day: string, today: string, count: number) =>
  `${formatLongDay(day)}${day === today ? ", hari ini" : ""}, ${
    count ? `${count} perkara` : "tiada apa-apa"
  }`

export function DayNumber({
  day,
  today,
  items,
}: {
  day: string
  today: string
  items: CalendarItem[]
}) {
  const isHoliday = items.some(
    ({ kind, isWorkday }) => kind === "holiday" && !isWorkday
  )
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none relative flex size-6 items-center justify-center self-center rounded-full text-xs tabular-nums",
        isHoliday && "font-semibold text-destructive",
        day === today && "bg-primary font-semibold text-primary-foreground"
      )}
    >
      {Number(day.slice(-2))}
    </span>
  )
}
