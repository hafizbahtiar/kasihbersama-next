"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { IconPicker } from "@/shared/components/form/icon-picker"
import { TextField } from "@/shared/components/form/text-field"
import { SettingsSection } from "@/shared/components/layout/settings-section"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { BUSINESS_ICON } from "@/shared/lib/icons"

import {
  removeTaxProfileAction,
  renameBusinessAction,
  setBusinessIconAction,
} from "../actions/tax-profile-actions"
import type { SavedAddress } from "../types/profile"
import type { TaxProfileSummary } from "../types/tax-profile"
import { BusinessDetails } from "./business-details"

export function BusinessSettings({
  business,
  addresses,
  canCheck,
}: {
  business: TaxProfileSummary
  addresses: SavedAddress[]
  /** Whether LHDN can be asked. */
  canCheck: boolean
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [isRenaming, setIsRenaming] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const { id, name, icon } = business

  return (
    <>
      <SettingsSection
        title="Nama perniagaan"
        description="Hanya anda melihatnya. Nama ini juga disalin kepada penjual untuk e-Invois."
      >
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="min-w-0 wrap-anywhere">{name}</p>
            <Button
              variant="outline"
              size="sm"
              onPress={() => setIsRenaming(true)}
            >
              Tukar nama
            </Button>
          </CardContent>
        </Card>
      </SettingsSection>
      <SettingsSection title="Ikon" description="Ditunjukkan dalam menu sisi.">
        <Card>
          <CardContent>
            <IconPicker
              about={name}
              icon={icon ?? BUSINESS_ICON}
              onPick={(picked) => unwrap(setBusinessIconAction(id, picked))}
            />
          </CardContent>
        </Card>
      </SettingsSection>
      <SettingsSection
        title="Maklumat untuk e-Invois"
        description="Apa yang penjual perlukan untuk mengeluarkan e-Invois atas nama perniagaan ini."
      >
        <BusinessDetails
          business={business}
          addresses={addresses}
          canCheck={canCheck}
        />
      </SettingsSection>
      <SettingsSection
        title="Padam perniagaan"
        description="Dipadam terus dan tidak boleh dipulihkan. Yang masih ada pelanggan, jualan, bil atau belanja tidak boleh dipadam."
      >
        <Card>
          <CardContent>
            <Button
              variant="destructive"
              size="sm"
              isDisabled={isBusy}
              onPress={() => setIsRemoving(true)}
            >
              Padam perniagaan
            </Button>
          </CardContent>
        </Card>
      </SettingsSection>
      <DialogPresence>
        {isRenaming ? (
          <FormDialog
            title="Tukar nama perniagaan"
            description="Gunakan nama yang didaftarkan dengan SSM, jika ada."
            submitLabel="Simpan"
            errorTitle="Nama tidak ditukar"
            onClose={() => setIsRenaming(false)}
            onSubmit={async (form) => {
              await unwrap(renameBusinessAction(id, String(form.get("name"))))
              setIsRenaming(false)
              router.refresh()
            }}
          >
            <TextField
              label="Nama perniagaan"
              name="name"
              defaultValue={name}
              maxLength={300}
              required
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={isRemoving}
        onOpenChange={setIsRemoving}
        title={`Padam ${name}?`}
        description="Perniagaan ini dan maklumat cukainya dipadam terus dan tidak boleh dipulihkan."
        confirmLabel="Padam"
        variant="destructive"
        onConfirm={() =>
          void run(
            () => unwrap(removeTaxProfileAction(id)),
            "Perniagaan dipadam.",
            "/home"
          )
        }
      />
    </>
  )
}
