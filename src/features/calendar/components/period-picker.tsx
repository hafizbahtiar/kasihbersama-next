"use client"

import { useState } from "react"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react"
import { Dialog } from "react-aria-components"

import { Button } from "@/shared/components/ui/button"
import { Popover, PopoverTrigger } from "@/shared/components/ui/popover"

import { monthDay, MONTHS } from "../lib/calendar"

/** The years the date fields accept. */
const FIRST = 2000
const LAST = 2099

/** The month on show. Pressed, any other month of any year is two presses away. */
export function PeriodPicker({
  title,
  day,
  today,
  onPick,
}: {
  title: string
  day: string
  today: string
  onPick: (day: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const shown = day.slice(0, 7)
  const [year, setYear] = useState(Number(day.slice(0, 4)))

  return (
    <PopoverTrigger
      isOpen={isOpen}
      onOpenChange={(open) => {
        setYear(Number(day.slice(0, 4)))
        setIsOpen(open)
      }}
    >
      <Button
        variant="ghost"
        aria-label={`${title}, pilih bulan dan tahun`}
        className="px-2 text-lg font-semibold"
      >
        {title}
        <ChevronDownIcon data-icon="inline-end" />
      </Button>
      <Popover placement="bottom start">
        <Dialog
          aria-label="Pilih bulan dan tahun"
          className="flex flex-col gap-2 outline-none"
        >
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Tahun sebelumnya"
              isDisabled={year <= FIRST}
              onPress={() => setYear(year - 1)}
            >
              <ChevronLeftIcon />
            </Button>
            <span aria-live="polite" className="font-medium tabular-nums">
              {year}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Tahun seterusnya"
              isDisabled={year >= LAST}
              onPress={() => setYear(year + 1)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map((name, index) => {
              const target = monthDay(year, index + 1, today)
              const isShown = target.startsWith(shown)
              return (
                <Button
                  key={name}
                  variant={
                    isShown ? "default" : target === today ? "outline" : "ghost"
                  }
                  aria-current={isShown ? "date" : undefined}
                  aria-label={`${name} ${year}`}
                  onPress={() => {
                    setIsOpen(false)
                    onPick(target)
                  }}
                >
                  {name}
                </Button>
              )
            })}
          </div>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  )
}
