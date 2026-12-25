"use client"

import { useEffect, useState, type ReactNode } from "react"

import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/components/ui/drawer"
import { useIsPresent } from "@/shared/components/dialog/dialog-presence"
import { SideSheet, type SheetSize } from "./side-sheet"
import { useIsMobile } from "@/shared/hooks/use-mobile"
import { cn } from "@/shared/lib/utils"

type ResponsiveDialogProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  /** Buttons. Rendered in the dialog's footer bar, or the drawer's. */
  footer?: ReactNode
  className?: string
  /**
   * For a form of many fields: on a desktop it gets the full height at the side,
   * and people drag it to the width they like, within these limits.
   */
  sheet?: SheetSize
}

/**
 * One dialog that is a centred modal on a desktop and a bottom sheet on a
 * phone.
 *
 * A centred modal on a small screen puts the form under the keyboard and above
 * the thumb; a sheet does neither. Since every form in this app can be opened
 * on either, the choice belongs here and not in each caller - a caller that
 * has to remember it is a caller that will forget.
 *
 * It carries no form logic on purpose: `children` is the form, and the caller
 * owns submit, validation and busy state.
 */
export function ResponsiveDialog({
  isOpen: isWanted,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  sheet,
}: ResponsiveDialogProps) {
  const isOpen = useIsPresent() && isWanted
  const isMobile = useIsMobile()
  // Building a form takes several frames. Answer the press first, by dimming the
  // page, and build after that. The drawer also needs it: it slides in only when
  // it was there, closed, a moment before.
  const [isReady, setIsReady] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // Closed before its content was built, it has nothing to fade out, and would
  // wait for that for ever, covering the page.
  if (!isOpen && !isReady) {
    return null
  }

  if (isMobile) {
    return (
      <Drawer
        open={isOpen && isReady}
        onOpenChange={(open, details) => {
          // A list or date picker opened from the form lives outside the
          // drawer. A press in there must not close the form.
          if (
            details.reason === "outside-press" &&
            details.event.target instanceof Element &&
            !details.event.target.closest("[data-slot^=drawer-]")
          ) {
            details.cancel()
          } else {
            onOpenChange(open)
          }
        }}
        showSwipeHandle
      >
        <DrawerContent className={className}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description ? (
              <DrawerDescription>{description}</DrawerDescription>
            ) : null}
          </DrawerHeader>
          {/* Boleh ditatal: borang yang lebih tinggi daripada sheet mesti masih
              boleh dicapai bila papan kekunci naik. */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {children}
          </div>
          {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
        </DrawerContent>
      </Drawer>
    )
  }

  if (sheet) {
    return (
      <SideSheet
        size={sheet}
        isOpen={isOpen}
        isReady={isReady}
        onOpenChange={onOpenChange}
        title={title}
        description={description}
        footer={footer}
      >
        {children}
      </SideSheet>
    )
  }

  return (
    <Dialog
      isOpen={isOpen}
      isReady={isReady}
      onOpenChange={onOpenChange}
      className={cn("sm:max-w-lg", className)}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? (
          <DialogDescription>{description}</DialogDescription>
        ) : null}
      </DialogHeader>
      {/* The padding leaves room for focus rings, which scrolling cuts off. */}
      <div className="-mx-4 -my-1 max-h-[calc(100dvh-12rem)] space-y-4 overflow-y-auto px-4 py-1">
        {children}
      </div>
      {footer ? <DialogFooter>{footer}</DialogFooter> : null}
    </Dialog>
  )
}
