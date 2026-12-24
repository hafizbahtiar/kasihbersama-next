"use client"

import { useState, type CSSProperties, type ReactNode } from "react"

import { ResizeHandle } from "@/shared/components/layout/resize-handle"
import {
  Sheet,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet"
import { useResizable } from "@/shared/hooks/use-resizable"

/** Widths in px. Each sheet has its own, and remembers its own. */
export type SheetSize = {
  id: string
  width: number
  min: number
  max: number
}

/** Always leaves this much of the page visible beside it. */
const PAGE_LEFT = 64

const storageKey = (id: string) => `sheet_width:${id}`

function readWidth({ id, width, min, max }: SheetSize) {
  try {
    const saved = Number(localStorage.getItem(storageKey(id)))
    return saved ? Math.min(max, Math.max(min, saved)) : width
  } catch {
    // No storage on the server, or when the browser blocks it.
    return width
  }
}

function saveWidth(id: string, width: number) {
  try {
    localStorage.setItem(storageKey(id), String(width))
  } catch {
    // Only the preference is lost.
  }
}

/** Part of `ResponsiveDialog`; use that instead. */
export function SideSheet({
  size,
  isOpen,
  isReady,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  size: SheetSize
  isOpen: boolean
  isReady: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}) {
  const [width, setWidth] = useState(() => readWidth(size))
  const { isResizing, handleProps } = useResizable({
    edge: "left",
    value: width,
    min: size.min,
    max: size.max,
    defaultValue: size.width,
    onChange: setWidth,
    onCommit: (next) => saveWidth(size.id, next),
  })

  return (
    <Sheet
      isOpen={isOpen}
      isReady={isReady}
      onOpenChange={onOpenChange}
      style={
        {
          "--sheet-width": `min(${width}px, 100vw - ${PAGE_LEFT}px)`,
        } as CSSProperties
      }
      data-resizing={isResizing || undefined}
      className="gap-0 data-[side=right]:w-(--sheet-width) data-[side=right]:sm:max-w-none"
    >
      <ResizeHandle
        {...handleProps}
        label="Ubah lebar panel"
        className="-left-2"
      />
      <SheetHeader className="border-b pr-12">
        <SheetTitle>{title}</SheetTitle>
        {description ? (
          <SheetDescription>{description}</SheetDescription>
        ) : null}
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      {footer ? (
        <SheetFooter className="flex-row justify-end border-t bg-muted/50">
          {footer}
        </SheetFooter>
      ) : null}
    </Sheet>
  )
}
