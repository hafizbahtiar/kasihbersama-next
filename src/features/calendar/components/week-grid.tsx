"use client"

import { useEffect, useRef } from "react"

import type { CircleColor } from "@/features/circles/types/circle"
import { dayName, weekdayOf } from "@/shared/lib/days"
import { Button } from "@/shared/components/ui/button"

import { blocksOf } from "../lib/week-grid"
import type { CalendarItem } from "../types/calendar"
import { ItemChip } from "./item-chip"
import { dayLabel, DayNumber } from "./month-grid"

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
/** `h-12` for each hour. */
const HOUR_PX = 48
/** Without a time, at the top. Pressing the day shows them all. */
const SHOWN = 3
const COLUMNS =
  "grid min-w-4xl grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] divide-x"

export function WeekGrid({
  days,
  day: opened,
  today,
  items,
  colors,
  onDay,
  onItem,
}: {
  days: string[]
  /** Scrolled to, where the week is wider than the screen. */
  day: string
  today: string
  /** With those of the night before the week. */
  items: CalendarItem[]
  colors: Record<string, CircleColor>
  onDay: (day: string) => void
  onItem: (item: CalendarItem) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = scroller.current
    const column = node?.querySelector<HTMLElement>(`[data-day="${opened}"]`)
    const hours = node?.querySelector<HTMLElement>("[data-hours]")
    // Most of what happens is after 7 in the morning.
    node?.scrollTo(
      (column?.offsetLeft ?? 0) - (hours?.offsetWidth ?? 0),
      7 * HOUR_PX
    )
  }, [opened])

  return (
    <div
      ref={scroller}
      className="relative max-h-[70dvh] min-h-96 overflow-auto rounded-xl border bg-card"
    >
      <div className={`${COLUMNS} sticky top-0 z-20 border-b bg-card`}>
        <div className="sticky left-0 z-10 bg-card" />
        {days.map((day) => {
          const own = items.filter((item) => item.day === day)
          const whole = own.filter(({ startsAt }) => !startsAt)
          return (
            <div
              key={day}
              data-day={day}
              className="flex min-w-0 flex-col gap-0.5 p-1"
            >
              <Button
                variant="ghost"
                aria-label={dayLabel(day, today, own.length)}
                onPress={() => onDay(day)}
                className="h-auto flex-col gap-0.5 py-1 text-xs font-normal text-muted-foreground"
              >
                {dayName(weekdayOf(day))}
                <DayNumber day={day} today={today} items={own} />
              </Button>
              {whole.slice(0, SHOWN).map((item) => (
                <ItemChip
                  key={item.id}
                  item={item}
                  colors={colors}
                  onPress={onItem}
                />
              ))}
              {whole.length > SHOWN ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto py-0.5 text-xs text-muted-foreground"
                  onPress={() => onDay(day)}
                >
                  +{whole.length - SHOWN} lagi
                </Button>
              ) : null}
            </div>
          )
        })}
      </div>
      <div className={COLUMNS}>
        <div data-hours className="sticky left-0 z-10 bg-card">
          {HOURS.map((hour) => (
            <div
              key={hour}
              className="h-12 pt-1 pr-2 text-right text-xs text-muted-foreground tabular-nums"
            >
              {String(hour).padStart(2, "0")}:00
            </div>
          ))}
        </div>
        {days.map((day) => (
          <div key={day} className="relative">
            {HOURS.map((hour) => (
              <div key={hour} className="h-12 border-b border-border/60" />
            ))}
            {blocksOf(items, day).map(
              ({ item, isRest, start, end, lane, lanes }) => (
                <ItemChip
                  key={item.id}
                  item={item}
                  colors={colors}
                  onPress={onItem}
                  isBlock
                  isRest={isRest}
                  className="absolute items-start overflow-hidden border border-card"
                  style={{
                    top: (start / 60) * HOUR_PX,
                    height: ((end - start) / 60) * HOUR_PX,
                    left: `${(lane / lanes) * 100}%`,
                    width: `${100 / lanes}%`,
                  }}
                />
              )
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
