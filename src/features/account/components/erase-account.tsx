"use client"

import { useState } from "react"

import { ProofFields, readProof } from "@/features/auth/components/proof-fields"
import { openAsNewSession } from "@/features/auth/lib/redirect"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { unwrap } from "@/shared/lib/action-result"

import { eraseAccountAction } from "../actions/account-actions"
import type { OwnedCircles } from "../types/account"

type EraseAccountProps = OwnedCircles & {
  hasSecondStep: boolean
  isSuperAdmin: boolean
}

export function EraseAccount({
  shared,
  alone,
  hasSecondStep,
  isSuperAdmin,
}: EraseAccountProps) {
  const [isOpen, setIsOpen] = useState(false)

  if (isSuperAdmin) {
    return (
      <Card>
        <CardContent className="text-muted-foreground">
          Akaun super admin tidak boleh dipadam, supaya sistem sentiasa ada
          penjaganya.
        </CardContent>
      </Card>
    )
  }
  if (shared.length) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <p className="text-muted-foreground">
            Anda pemilik circle yang masih ada ahli lain. Serahkan kepada ahli
            lain atau padamkannya dahulu, supaya keluarga anda tidak kehilangan
            rekod mereka.
          </p>
          <div className="flex flex-wrap gap-2">
            {shared.map(({ id, name }) => (
              <LinkButton
                key={id}
                href={`/circles/${id}/settings`}
                variant="outline"
                size="sm"
                className="max-w-full"
              >
                <span className="truncate">{name}</span>
              </LinkButton>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  const names = alone.map(({ name }) => name).join(", ")
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="min-w-0 flex-1 basis-64 wrap-anywhere text-muted-foreground">
          Profil, kenderaan, belanja, tugasan, acara dan gambar anda dipadam
          terus.
          {names
            ? ` Begitu juga circle anda yang tiada ahli lain: ${names}.`
            : ""}{" "}
          Rekod yang anda tambah dalam circle lain kekal untuk keluarga itu.
        </p>
        <Button variant="destructive" size="sm" onPress={() => setIsOpen(true)}>
          Padam akaun
        </Button>
      </CardContent>
      <DialogPresence>
        {isOpen ? (
          <FormDialog
            title="Padam akaun anda?"
            description="Ini tidak boleh dibatalkan. Muat turun data anda dahulu jika anda mahu menyimpannya."
            submitLabel="Padam akaun"
            errorTitle="Akaun tidak dipadam"
            onClose={() => setIsOpen(false)}
            onSubmit={async (form) => {
              await unwrap(eraseAccountAction(readProof(form)))
              // Once the form counts as saved, or the browser asks to stay.
              setTimeout(() => openAsNewSession("/account-deleted"))
            }}
          >
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </Card>
  )
}
