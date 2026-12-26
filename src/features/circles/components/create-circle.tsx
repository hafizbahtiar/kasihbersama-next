"use client"

import { useRouter } from "next/navigation"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { unwrap } from "@/shared/lib/action-result"

import { createCircleAction } from "../actions/circle-actions"
import { CircleNameField } from "./circle-name-field"

export function CreateCircleDialog({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) {
  const router = useRouter()
  return (
    <DialogPresence>
      {isOpen ? (
        <FormDialog
          title="Cipta circle"
          description="Ruang tertutup untuk satu keluarga. Anda menjadi pemiliknya."
          submitLabel="Cipta"
          errorTitle="Circle tidak dicipta"
          onClose={onClose}
          onSubmit={async (form) => {
            const id = await unwrap(
              createCircleAction(String(form.get("name")), crypto.randomUUID())
            )
            onClose()
            router.push(`/circles/${id}`)
            // The sidebar lists the circles too.
            router.refresh()
          }}
        >
          <CircleNameField />
        </FormDialog>
      ) : null}
    </DialogPresence>
  )
}
