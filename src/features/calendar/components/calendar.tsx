"use client"

import { useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import type { Circle } from "@/features/circles/types/circle"
import { LinkButton } from "@/shared/components/ui/button"
import { ButtonGroup } from "@/shared/components/ui/button-group"

import {
  calendarPath,
  daysOf,
  formatLongDay,
  formatPeriod,
  stepDay,
} from "../lib/calendar"
import type { CalendarItem, CalendarView } from "../types/calendar"
import { CalendarTable } from "./calendar-table"
import { DayGrid } from "./day-grid"

const VIEWS: { view: CalendarView; label: string }[] = [
  { view: "month", label: "Bulan" },
  { view: "week", label: "Minggu" },
  { view: "list", label: "Senarai" },
]

/** Give it the day and view as `key`: another one starts afresh. */
export function Calendar({
  base,
  circles,
  isAll,
  userId,
  day,
  today,
  view,
  items,
}: {
  base: string
  circles: Circle[]
  isAll?: boolean
  userId: string
  /** The one selected at first. Its month or week is shown. */
  day: string
  today: string
  view: CalendarView
  items: CalendarItem[]
}) {
  const [selected, setSelected] = useState(day)
  const days = daysOf(day, view)
  const period = view === "week" ? "Minggu" : "Bulan"
  const step = (count: 1 | -1, label: string, icon: React.ReactNode) => {
    const target = stepDay(day, view, count, today)
    return (
      <LinkButton
        href={target && calendarPath(base, target, view)}
        isDisabled={!target}
        variant="outline"
        size="icon"
        aria-label={label}
      >
        {icon}
      </LinkButton>
    )
  }
  const table = {
    base,
    circles,
    isAll,
    userId,
    days,
    view,
    newDay: selected,
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-semibold" aria-live="polite">
          {formatPeriod(days, view)}
        </h2>
        <ButtonGroup aria-label="Tukar tarikh">
          {step(-1, `${period} sebelumnya`, <ChevronLeftIcon />)}
          <LinkButton
            href={calendarPath(base, today, view)}
            onPress={() => {
              // Already there, the link alone would do nothing.
              if (days.includes(today)) {
                setSelected(today)
              }
            }}
            variant="outline"
          >
            Hari ini
          </LinkButton>
          {step(1, `${period} seterusnya`, <ChevronRightIcon />)}
        </ButtonGroup>
        <ButtonGroup aria-label="Paparan">
          {VIEWS.map((option) => (
            <LinkButton
              key={option.view}
              href={calendarPath(base, selected, option.view)}
              aria-current={option.view === view ? "true" : undefined}
              variant={option.view === view ? "secondary" : "outline"}
            >
              {option.label}
            </LinkButton>
          ))}
        </ButtonGroup>
      </div>
      {view === "list" ? (
        <CalendarTable {...table} items={items} />
      ) : (
        <>
          <DayGrid
            days={days}
            today={today}
            items={items}
            selected={selected}
            onSelect={setSelected}
          />
          <CalendarTable
            {...table}
            items={items.filter((item) => item.day === selected)}
            onSaved={setSelected}
            heading={
              <h3 className="font-semibold" aria-live="polite">
                {formatLongDay(selected)}
              </h3>
            }
          />
        </>
      )}
    </>
  )
}
