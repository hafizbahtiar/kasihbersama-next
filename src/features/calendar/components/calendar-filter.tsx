"use client"

import { useRouter } from "next/navigation"
import { ListFilterIcon } from "lucide-react"
import { Dialog } from "react-aria-components"

import type { Circle } from "@/features/circles/types/circle"
import { STATES } from "@/features/system/lib/address"
import { Button } from "@/shared/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import { Popover, PopoverTrigger } from "@/shared/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"

import {
  ALL_STATES,
  HOLIDAYS_COOKIE,
  NATIONWIDE,
  NO_HOLIDAYS,
} from "../lib/holidays"

const EVERYTHING = "everything"

/** What the calendar shows: which circle, and whose public holidays. */
export function CalendarFilter({
  circles,
  circleId,
  onCircle,
  holidayPick,
}: {
  circles: Circle[]
  circleId: string | null
  onCircle: (circleId: string | null) => void
  holidayPick: string
}) {
  const router = useRouter()
  const shown = circles.find(({ id }) => id === circleId)

  return (
    <PopoverTrigger>
      <Button
        variant="outline"
        aria-label={shown ? `Tapis, kini ${shown.name}` : "Tapis"}
        className="max-w-48 min-w-0"
      >
        <ListFilterIcon data-icon="inline-start" />
        <span className="truncate">{shown?.name ?? "Tapis"}</span>
      </Button>
      <Popover placement="bottom end">
        <Dialog
          aria-label="Tapis kalendar"
          className="flex flex-col gap-4 p-1 outline-none"
        >
          {circles.length ? (
            <Field>
              <FieldLabel id="filter-circle">Circle</FieldLabel>
              <Select
                aria-labelledby="filter-circle"
                value={circleId ?? EVERYTHING}
                onChange={(value) =>
                  onCircle(value === EVERYTHING ? null : String(value))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem id={EVERYTHING}>Semua</SelectItem>
                  {circles.map(({ id, name }) => (
                    <SelectItem key={id} id={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}
          <Field>
            <FieldLabel id="filter-holidays">Cuti umum</FieldLabel>
            <Select
              aria-labelledby="filter-holidays"
              value={holidayPick}
              onChange={(value) => {
                // Kept in this browser.
                document.cookie = `${HOLIDAYS_COOKIE}=${encodeURIComponent(String(value))}; path=/; max-age=31536000; samesite=lax`
                router.refresh()
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem id={ALL_STATES}>Semua negeri</SelectItem>
                {STATES.map((state) => (
                  <SelectItem key={state} id={state}>
                    {state}
                  </SelectItem>
                ))}
                <SelectItem id={NATIONWIDE}>Seluruh Malaysia sahaja</SelectItem>
                <SelectItem id={NO_HOLIDAYS}>Jangan tunjuk</SelectItem>
              </SelectContent>
            </Select>
            <FieldDescription>
              Pilih negeri anda untuk tahu hari mana yang cuti di situ.
            </FieldDescription>
          </Field>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  )
}
