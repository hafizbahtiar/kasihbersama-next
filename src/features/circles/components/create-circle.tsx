"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { UsersRoundIcon } from "lucide-react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { Button } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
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

/** For someone new: on a phone the sidebar, with its own button, is hidden. */
export function NoCircles() {
  const [isCreating, setIsCreating] = useState(false)
  return (
    <>
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersRoundIcon />
          </EmptyMedia>
          <EmptyTitle>Belum ada circle</EmptyTitle>
          <EmptyDescription>
            Cipta satu untuk keluarga anda, atau minta ahli keluarga menjemput
            e-mel anda.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onPress={() => setIsCreating(true)}>Cipta circle</Button>
        </EmptyContent>
      </Empty>
      <CreateCircleDialog
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
      />
    </>
  )
}
