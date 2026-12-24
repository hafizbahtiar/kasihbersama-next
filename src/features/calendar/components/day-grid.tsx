"use client"

import { WEEKDAYS } from "@/features/shifts/lib/week"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

import { formatLongDay, weekdayOf } from "../lib/calendar"
import { KINDS } from "../lib/kinds"
import type { CalendarItem, CalendarKind } from "../types/calendar"
import { KindDot } from "./kind-dot"

/** The month or week `days` covers, from Monday to Sunday. */
export function DayGrid({
  days,
  today,
  items,
  selected,
  onSelect,
}: {
  days: string[]
  today: string
  items: CalendarItem[]
  selected: string
  onSelect: (day: string) => void
}) {
  const isWeek = days.length === 7
  // What fits in one day. The rest is in the table once it is pressed.
  const shown = isWeek ? 8 : 3
  const before = weekdayOf(days[0]) - 1
  const after = 7 - weekdayOf(days[days.length - 1])
  const blanks = (count: number) =>
    Array.from({ length: count }, (_, index) => (
      <div key={index} className="bg-muted/60" />
    ))

  return (
    <div className="@container space-y-3">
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
        {blanks(before)}
        {days.map((day) => {
          const own = items.filter((item) => item.day === day)
          return (
            <Button
              key={day}
              variant="ghost"
              aria-pressed={day === selected}
              aria-label={`${formatLongDay(day)}${
                day === today ? ", hari ini" : ""
              }, ${own.length ? `${own.length} perkara` : "tiada apa-apa"}`}
              onPress={() => onSelect(day)}
              className={cn(
                "h-auto min-h-14 min-w-0 flex-col items-stretch justify-start gap-1 rounded-none border-0 bg-card p-1.5 font-normal focus-visible:z-10 @3xl:p-2",
                isWeek ? "@3xl:min-h-72" : "@3xl:min-h-28",
                day === selected && "ring-2 ring-primary ring-inset"
              )}
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center self-center rounded-full text-xs tabular-nums @3xl:self-start",
                  day === today &&
                    "bg-primary font-semibold text-primary-foreground"
                )}
              >
                {Number(day.slice(-2))}
              </span>
              <span className="flex flex-wrap justify-center gap-1 @3xl:hidden">
                {own.slice(0, 3).map((item) => (
                  <KindDot key={item.id} kind={item.kind} />
                ))}
              </span>
              <span className="hidden min-w-0 flex-col gap-0.5 text-left text-xs @3xl:flex">
                {own.slice(0, shown).map((item) => (
                  <span key={item.id} className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <KindDot kind={item.kind} />
                      <span className="truncate">{item.title}</span>
                    </span>
                    {isWeek ? (
                      <span className="block truncate pl-3.5 text-muted-foreground">
                        {item.note}
                      </span>
                    ) : null}
                  </span>
                ))}
                {own.length > shown ? (
                  <span className="text-muted-foreground">
                    +{own.length - shown} lagi
                  </span>
                ) : null}
              </span>
            </Button>
          )
        })}
        {blanks(after)}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {(Object.keys(KINDS) as CalendarKind[]).map((kind) => (
          <li key={kind} className="flex items-center gap-1.5">
            <KindDot kind={kind} />
            {KINDS[kind].label}
          </li>
        ))}
      </ul>
    </div>
  )
}
