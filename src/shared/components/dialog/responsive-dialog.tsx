"use client"

import type { ReactNode } from "react"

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
import {
  Sheet,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet"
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
  /** A form of many fields: on a desktop it gets the full height, at the side. */
  isLong?: boolean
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
  isOpen,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  isLong = false,
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={onOpenChange} showSwipeHandle>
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

  if (isLong) {
    return (
      <Sheet
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        // A stray click beside it must not throw away everything typed.
        isDismissable={false}
        className={cn("gap-0 data-[side=right]:sm:max-w-lg", className)}
      >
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

  return (
    <Dialog
      isOpen={isOpen}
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
