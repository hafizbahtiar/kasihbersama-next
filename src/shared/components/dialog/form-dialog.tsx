"use client"

import { useId, type ReactNode } from "react"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { Button } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import type { SheetSize } from "@/shared/components/dialog/side-sheet"
import { useFormGuard } from "@/shared/hooks/use-form-guard"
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
  sheet?: SheetSize
}

/**
 * Mount it only while open, so each opening starts empty. Closing it asks first
 * when something was typed; `onSubmit` closes it without asking.
 */
export function FormDialog({
  title,
  description,
  submitLabel,
  errorTitle,
  onClose,
  onSubmit,
  children,
  sheet,
}: FormDialogProps) {
  const formId = useId()
  const { submit, isSubmitting, error } = useSubmit()
  const { formRef, leave } = useFormGuard()
  const close = () => leave(onClose)

  return (
    <ResponsiveDialog
      isOpen
      sheet={sheet}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          close()
        }
      }}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onPress={close}>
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
        ref={formRef}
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
