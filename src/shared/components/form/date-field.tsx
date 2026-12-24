"use client"

import { useId, useState } from "react"
import { parseDate, type CalendarDate } from "@internationalized/date"
import { CalendarIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Calendar } from "@/shared/components/ui/calendar"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { Popover, PopoverTrigger } from "@/shared/components/ui/popover"
import { formatDay } from "@/shared/lib/format-date"

type Props = {
  label: string
  name: string
  min?: string
  max?: string
} & (
  | { required: true; defaultValue: string }
  | { required?: false; defaultValue?: string | null }
)

/** Sends `YYYY-MM-DD`, or empty. A required one always holds a date. */
export function DateField({
  label,
  name,
  defaultValue,
  min = "2000-01-01",
  max = "2099-12-31",
  required,
}: Props) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [date, setDate] = useState<CalendarDate | null>(
    defaultValue ? parseDate(defaultValue) : null
  )
  const text = date ? formatDay(date.toString()) : "Pilih tarikh"
  const pick = (picked: CalendarDate | null) => {
    setDate(picked)
    setIsOpen(false)
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input type="hidden" name={name} value={date?.toString() ?? ""} />
      <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
        <Button
          id={id}
          variant="outline"
          aria-label={`${label}: ${text}`}
          data-empty={!date}
          className="w-full justify-between font-normal data-[empty=true]:text-muted-foreground"
        >
          {text}
          <CalendarIcon data-icon="inline-end" />
        </Button>
        <Popover className="w-auto gap-0 p-0" placement="bottom start">
          <Calendar
            aria-label={label}
            captionLayout="dropdown"
            value={date}
            onChange={pick}
            minValue={parseDate(min)}
            maxValue={parseDate(max)}
            autoFocus
          />
          {date && !required ? (
            <div className="border-t p-1">
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onPress={() => pick(null)}
              >
                Kosongkan
              </Button>
            </div>
          ) : null}
        </Popover>
      </PopoverTrigger>
    </Field>
  )
}
