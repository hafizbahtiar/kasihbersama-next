"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { unwrap } from "@/shared/lib/action-result"

import { changePasswordAction } from "../actions/account-actions"
import { PasswordField } from "./password-field"
import { ProofFields, readProof } from "./proof-fields"

export function PasswordSettings({
  hasSecondStep,
}: {
  hasSecondStep: boolean
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="text-muted-foreground">
          Menukarnya melog keluar semua tempat lain.
        </p>
        <Button variant="outline" size="sm" onPress={() => setIsOpen(true)}>
          Tukar kata laluan
        </Button>
      </CardContent>
      <DialogPresence>
        {isOpen ? (
          <FormDialog
            title="Tukar kata laluan"
            description="Anda kekal log masuk di sini. Pelayar dan peranti lain perlu log masuk semula."
            submitLabel="Tukar"
            errorTitle="Kata laluan tidak ditukar"
            onClose={() => setIsOpen(false)}
            onSubmit={async (form) => {
              await unwrap(
                changePasswordAction({
                  newPassword: String(form.get("newPassword")),
                  ...readProof(form),
                })
              )
              setIsOpen(false)
              toast.success("Kata laluan ditukar.")
              router.refresh()
            }}
          >
            <ProofFields hasSecondStep={hasSecondStep} />
            <PasswordField
              name="newPassword"
              label="Kata laluan baharu"
              isNew
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </Card>
  )
}
