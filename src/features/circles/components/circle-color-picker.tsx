"use client"

import { useState } from "react"

import { Button } from "@/shared/components/ui/button"
import { Popover, PopoverTrigger } from "@/shared/components/ui/popover"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/components/ui/toggle-group"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { cn } from "@/shared/lib/utils"

import { setCircleColorAction } from "../actions/circle-actions"
import { COLORS } from "../lib/colors"
import type { Circle, CircleColor } from "../types/circle"

export function CircleColorPicker({
  circle,
  color,
  label,
  variant = "outline",
}: {
  circle: Circle
  color: CircleColor
  /** What the button says. */
  label: string
  variant?: "outline" | "ghost"
}) {
  const { run, isBusy } = useQuickAction()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        variant={variant}
        size={variant === "ghost" ? "sm" : "default"}
        isDisabled={isBusy}
        aria-label={`Tukar warna ${circle.name}, sekarang ${COLORS[color].label}`}
        className="max-w-60"
      >
        <span
          className={cn("size-2.5 shrink-0 rounded-full", COLORS[color].dot)}
        />
        <span className="truncate">{label}</span>
      </Button>
      <Popover className="w-auto">
        <ToggleGroup
          aria-label={`Warna ${circle.name}`}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[color]}
          onSelectionChange={([picked]) => {
            setIsOpen(false)
            void run(
              () => unwrap(setCircleColorAction(circle.id, String(picked))),
              "Warna disimpan."
            )
          }}
          className="grid grid-cols-4"
        >
          {Object.entries(COLORS).map(([key, { label: name, dot }]) => (
            <ToggleGroupItem key={key} id={key} aria-label={name}>
              <span className={cn("size-4 rounded-full", dot)} />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-xs text-muted-foreground">
          Hanya anda melihat warna ini.
        </p>
      </Popover>
    </PopoverTrigger>
  )
}
