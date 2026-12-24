"use client"

import { useId, type ReactNode } from "react"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { Button } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { messageForError } from "@/shared/lib/app-error"

type FormDialogProps = {
  title: string
  description: string
  submitLabel: string
  errorTitle: string
  onClose: () => void
  onSubmit: (form: FormData) => Promise<void>
  children: ReactNode
  isLong?: boolean
}

/** Mount it only while open, so each opening starts empty. */
export function FormDialog({
  title,
  description,
  submitLabel,
  errorTitle,
  onClose,
  onSubmit,
  children,
  isLong,
}: FormDialogProps) {
  const formId = useId()
  const { submit, isSubmitting, error } = useSubmit()

  return (
    <ResponsiveDialog
      isOpen
      isLong={isLong}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onPress={onClose}>
            Batal
          </Button>
          <Button type="submit" form={formId} isDisabled={isSubmitting}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        method="post"
        id={formId}
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          void submit(() => onSubmit(form))
        }}
      >
        <FieldGroup>
          {error ? (
            <ErrorBanner title={errorTitle} message={messageForError(error)} />
          ) : null}
          {children}
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  )
}
