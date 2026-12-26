"use client"

import { useState } from "react"

import { Button } from "@/shared/components/ui/button"
import { Popover, PopoverTrigger } from "@/shared/components/ui/popover"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/components/ui/toggle-group"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import type { IconName } from "@/shared/lib/icon-names"
import { ICONS } from "@/shared/lib/icons"

/** Saves as soon as one is picked. */
export function IconPicker({
  about,
  icon,
  onPick,
}: {
  /** Whose icon it is. */
  about: string
  icon: IconName
  onPick: (icon: string) => Promise<unknown>
}) {
  const { run, isBusy } = useQuickAction()
  const [isOpen, setIsOpen] = useState(false)
  const { label, icon: Current } = ICONS[icon]

  return (
    <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        variant="outline"
        isDisabled={isBusy}
        aria-label={`Tukar ikon ${about}, sekarang ${label}`}
      >
        <Current data-icon="inline-start" />
        {label}
      </Button>
      <Popover className="w-auto">
        <ToggleGroup
          aria-label={`Ikon ${about}`}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[icon]}
          onSelectionChange={([picked]) => {
            setIsOpen(false)
            void run(() => onPick(String(picked)), "Ikon disimpan.")
          }}
          className="grid grid-cols-6"
        >
          {Object.entries(ICONS).map(([name, { label: title, icon: Icon }]) => (
            <ToggleGroupItem key={name} id={name} aria-label={title}>
              <Icon />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Popover>
    </PopoverTrigger>
  )
}
