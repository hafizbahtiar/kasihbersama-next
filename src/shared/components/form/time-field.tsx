"use client"

import { useId, useState } from "react"
import { ClockIcon } from "lucide-react"
import { Dialog } from "react-aria-components"

import { Button } from "@/shared/components/ui/button"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { Popover, PopoverTrigger } from "@/shared/components/ui/popover"
import { SelectItem, SelectList } from "@/shared/components/ui/select"
import { formatTime } from "@/shared/lib/days"
import { cn } from "@/shared/lib/utils"

const numbers = (count: number) =>
  Array.from({ length: count }, (_, at) => String(at).padStart(2, "0"))
// "8 pagi" and "8 malam", so nobody picks the wrong half of the day.
const HOURS = numbers(24).map((id) => ({ id, label: formatTime(`${id}:00`) }))
const MINUTES = numbers(60).map((id) => ({ id, label: id }))
/** Where the hours start when none is picked: few things happen at midnight. */
const MORNING = "08"

/** Sends `HH:MM`, or empty. */
export function TimeField({
  label,
  name,
  defaultValue,
}: {
  label: string
  name: string
  defaultValue?: string | null
}) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [time, setTime] = useState(defaultValue ?? "")
  const [hour, minute] = time.split(":")
  const text = time ? formatTime(time) : "Pilih masa"

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input type="hidden" name={name} value={time} />
      <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
        <Button
          id={id}
          variant="outline"
          aria-label={`${label}: ${text}`}
          data-empty={!time}
          className="w-full justify-between font-normal data-[empty=true]:text-muted-foreground"
        >
          {text}
          <ClockIcon data-icon="inline-end" />
        </Button>
        <Popover className="w-64 gap-0 p-0" placement="bottom start">
          <Dialog
            aria-label={label}
            className="flex min-h-0 flex-col outline-none"
          >
            <div className="flex h-60 min-h-0 divide-x">
              <Column
                label="Jam"
                items={HOURS}
                selected={hour}
                start={MORNING}
                autoFocus
                className="flex-1"
                onPick={(picked) => setTime(`${picked}:${minute ?? "00"}`)}
              />
              <Column
                label="Minit"
                items={MINUTES}
                selected={minute}
                className="w-20"
                // Without an hour there is no time yet.
                isDisabled={!hour}
                onPick={(picked) => {
                  setTime(`${hour}:${picked}`)
                  setIsOpen(false)
                }}
              />
            </div>
            <div className="flex justify-between border-t p-1">
              <Button
                variant="ghost"
                size="sm"
                isDisabled={!time}
                onPress={() => {
                  setTime("")
                  setIsOpen(false)
                }}
              >
                Kosongkan
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setIsOpen(false)}
              >
                Selesai
              </Button>
            </div>
          </Dialog>
        </Popover>
      </PopoverTrigger>
    </Field>
  )
}

/** Runs as the row appears, so later presses do not move the list. */
function scrollToMiddle(row: HTMLElement | null) {
  const list = row?.parentElement
  if (list) {
    list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2
  }
}

/**
 * Also puts the keyboard there. The list's own `autoFocus` would start at
 * midnight. A frame later, because the dialog takes the focus as it opens, and
 * scrolled last, because the list goes back to its top when it gets the focus.
 */
function startHere(row: HTMLElement | null) {
  requestAnimationFrame(() => {
    row?.focus({ preventScroll: true })
    scrollToMiddle(row)
  })
}

function Column({
  label,
  items,
  selected,
  start,
  autoFocus,
  isDisabled,
  className,
  onPick,
}: {
  label: string
  items: { id: string; label: string }[]
  selected?: string
  /** Shown first while nothing is picked. */
  start?: string
  autoFocus?: boolean
  isDisabled?: boolean
  className: string
  onPick: (id: string) => void
}) {
  const id = useId()
  const [first] = useState(selected || start)

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <p
        id={id}
        className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground"
      >
        {label}
      </p>
      <SelectList
        aria-labelledby={id}
        items={items}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={selected ? [selected] : []}
        disabledKeys={isDisabled ? items.map((item) => item.id) : []}
        onSelectionChange={(keys) => onPick(String([...keys][0]))}
        className="relative min-h-0 flex-1 overscroll-contain p-1"
      >
        {(item) => (
          <SelectItem
            id={item.id}
            ref={
              item.id !== first
                ? undefined
                : autoFocus
                  ? startHere
                  : scrollToMiddle
            }
            // Taller for a thumb.
            className="pointer-coarse:py-2.5"
          >
            {item.label}
          </SelectItem>
        )}
      </SelectList>
    </div>
  )
}
