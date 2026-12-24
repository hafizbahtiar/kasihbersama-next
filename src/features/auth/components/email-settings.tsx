"use client"

import { useState } from "react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { unwrap } from "@/shared/lib/action-result"

import { changeEmailAction } from "../actions/account-actions"
import { EmailField } from "./email-field"
import { ProofFields, readProof } from "./proof-fields"

export function EmailSettings({
  email,
  hasSecondStep,
}: {
  email: string
  hasSecondStep: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [sentTo, setSentTo] = useState<string>()

  return (
    <Card>
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <p className="min-w-0 font-medium wrap-break-word">{email}</p>
          <Button variant="outline" size="sm" onPress={() => setIsOpen(true)}>
            Tukar e-mel
          </Button>
        </div>
        <p
          role="status"
          className="wrap-break-word text-muted-foreground not-empty:mt-3"
        >
          {sentTo
            ? `Buka e-mel yang kami hantar ke ${sentTo} dan tekan pautannya dalam masa 1 jam. Sehingga itu, e-mel anda tidak berubah.`
            : null}
        </p>
      </CardContent>
      <DialogPresence>
        {isOpen ? (
          <FormDialog
            title="Tukar e-mel"
            description="Kami menghantar pautan ke e-mel baharu. E-mel anda berubah selepas pautan itu disahkan."
            submitLabel="Hantar pautan"
            errorTitle="Pautan tidak dihantar"
            onClose={() => setIsOpen(false)}
            onSubmit={async (form) => {
              setSentTo(
                await unwrap(
                  changeEmailAction({
                    email: String(form.get("email")),
                    ...readProof(form),
                  })
                )
              )
              setIsOpen(false)
            }}
          >
            <EmailField label="E-mel baharu" />
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </Card>
  )
}
