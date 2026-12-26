"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CopyIcon, ExternalLinkIcon } from "lucide-react"
import { toast } from "sonner"

import { ChoiceField } from "@/shared/components/form/choice-field"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import { listTaxProfilesAction } from "../actions/tax-profile-actions"
import { asMessage, isComplete, kindOf } from "../lib/tax-profile"
import type { TaxProfile } from "../types/tax-profile"

/** Handed over at once although it may still be on its way, as Safari wants. */
export async function copyTaxProfile(
  profile: TaxProfile | Promise<TaxProfile>
) {
  const text = Promise.resolve(profile).then(
    (it) => new Blob([asMessage(it)], { type: "text/plain" })
  )
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })])
    toast.success("Disalin. Tampal dalam mesej atau borang penjual.")
  } catch {
    toast.error("Tidak dapat menyalin. Pilih teks itu dan salin sendiri.")
  }
}

/** One's own details to give to a seller, fetched only when this is opened. */
export function CopyTaxProfile({
  formHref,
  preferredId,
}: {
  formHref?: string
  /** The business it was bought for. */
  preferredId?: string
}) {
  const [profiles, setProfiles] = useState<TaxProfile[]>()
  const [error, setError] = useState<string>()
  const [chosen, setChosen] = useState(preferredId)
  useEffect(() => {
    let isShown = true
    unwrap(listTaxProfilesAction()).then(
      (list) => isShown && setProfiles(list),
      (cause) => isShown && setError(messageForError(cause))
    )
    return () => {
      isShown = false
    }
  }, [])

  const profile =
    profiles?.find(({ id }) => id === chosen) ??
    profiles?.find(({ idType }) => idType !== "BRN") ??
    profiles?.[0]
  const openForm = formHref ? (
    <LinkButton
      href={formHref}
      target="_blank"
      rel="noreferrer noopener"
      variant={profile ? "default" : "outline"}
      onPress={() => {
        if (profile) {
          void copyTaxProfile(profile)
        }
      }}
    >
      <ExternalLinkIcon data-icon="inline-start" />
      {profile ? "Salin dan buka borang" : "Buka borang"}
    </LinkButton>
  ) : null

  return (
    <div className="flex flex-col gap-3 text-sm">
      {profile ? (
        <>
          {profiles!.length > 1 ? (
            <ChoiceField
              label="Atas nama"
              name="taxProfile"
              defaultValue={profile.id}
              onChange={setChosen}
              options={profiles!.map(({ id, name, idType }) => ({
                value: id,
                label: `${name} (${kindOf(idType)})`,
              }))}
            />
          ) : null}
          <p className="rounded-lg bg-muted p-3 wrap-anywhere whitespace-pre-line select-text">
            {asMessage(profile)}
          </p>
          {isComplete(profile) ? null : (
            <p className="text-muted-foreground">
              Penjual memerlukan TIN dan nombor SSM perniagaan. Tambah di{" "}
              <Link
                href="/profile?tab=einvoice"
                className="text-foreground underline underline-offset-4"
              >
                Maklumat cukai
              </Link>
              .
            </p>
          )}
          {openForm ?? (
            <Button onPress={() => void copyTaxProfile(profile)}>
              <CopyIcon data-icon="inline-start" />
              Salin
            </Button>
          )}
        </>
      ) : (
        <>
          <p role="status" className="text-muted-foreground">
            {error ??
              (profiles
                ? "Anda belum menyimpan maklumat cukai. Simpan sekali, kemudian salin setiap kali penjual memintanya."
                : "Memuatkan maklumat anda...")}
          </p>
          {profiles ? (
            <LinkButton href="/profile?tab=einvoice">
              Tambah maklumat cukai saya
            </LinkButton>
          ) : null}
          {openForm}
        </>
      )}
    </div>
  )
}
