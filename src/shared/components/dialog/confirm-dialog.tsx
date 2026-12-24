"use client"

import type { ReactNode } from "react"

import {
  DialogPresence,
  useIsPresent,
} from "@/shared/components/dialog/dialog-presence"
import { Button } from "@/shared/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"

type ConfirmDialogProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: "default" | "destructive"
  icon?: ReactNode
  onConfirm: () => void
}

/**
 * Keeps what it asked while it fades out, though the caller has by then
 * forgotten what it was about.
 */
export function ConfirmDialog({ isOpen, ...question }: ConfirmDialogProps) {
  const isPresent = useIsPresent()

  return (
    <DialogPresence>
      {isPresent && isOpen ? <Question {...question} /> : null}
    </DialogPresence>
  )
}

function Question({
  onOpenChange,
  title,
  description,
  confirmLabel = "Teruskan",
  cancelLabel = "Batal",
  variant = "default",
  icon,
  onConfirm,
}: Omit<ConfirmDialogProps, "isOpen">) {
  const isPresent = useIsPresent()
  return (
    <AlertDialog isOpen={isPresent} onOpenChange={onOpenChange}>
      <AlertDialogHeader>
        {icon ? <AlertDialogMedia>{icon}</AlertDialogMedia> : null}
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel onPress={() => onOpenChange(false)}>
          {cancelLabel}
        </AlertDialogCancel>
        <Button
          variant={variant === "destructive" ? "destructive" : "default"}
          isDisabled={!isPresent}
          onPress={() => {
            onConfirm()
            onOpenChange(false)
          }}
        >
          {confirmLabel}
        </Button>
      </AlertDialogFooter>
    </AlertDialog>
  )
}
