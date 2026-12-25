"use client"

import { useId, type ReactNode } from "react"
import { ChevronRightIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

/**
 * A part of a form or record that most people can leave closed. Closed, its
 * fields are still sent, so closing it loses nothing.
 */
export function FormSection({
  label,
  summary,
  isOpen,
  onOpenChange,
  children,
}: {
  label: string
  /** What is inside, in a few words. */
  summary: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <Button
        variant="ghost"
        className="-mx-2 h-auto min-h-10 justify-between gap-3 px-2 text-left whitespace-normal"
        aria-expanded={isOpen}
        aria-controls={id}
        onPress={() => onOpenChange(!isOpen)}
      >
        {label}
        <span className="flex min-w-0 items-center gap-1.5 font-normal text-muted-foreground">
          {summary}
          <ChevronRightIcon
            className={cn("transition-transform", isOpen && "rotate-90")}
          />
        </span>
      </Button>
      <div
        id={id}
        role="group"
        aria-label={label}
        className={cn("flex-col gap-4", isOpen ? "flex" : "hidden")}
      >
        {children}
      </div>
    </div>
  )
}
