"use client"

import { useRouter } from "next/navigation"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { unwrap } from "@/shared/lib/action-result"

import {
  addTaxProfileAction,
  editTaxProfileAction,
} from "../actions/tax-profile-actions"
import type { SavedAddress } from "../types/profile"
import type { TaxProfile } from "../types/tax-profile"
import { readTaxProfileFields, TaxProfileFields } from "./tax-profile-fields"

/** Adds one's own details, or changes `editing`. */
export function TaxProfileDialog({
  editing,
  addresses,
  contact,
  canChangeType,
  onClose,
}: {
  editing?: TaxProfile
  addresses: SavedAddress[]
  /** What a new one starts with. */
  contact?: { email: string; phone: string }
  canChangeType: boolean
  onClose: () => void
}) {
  const router = useRouter()
  return (
    <FormDialog
      title={editing ? "Sunting maklumat" : "Tambah maklumat"}
      description="Hanya anda melihatnya. TIN dan nombor pengenalan disulitkan."
      submitLabel={editing ? "Simpan" : "Tambah"}
      errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
      sheet={{ id: "tax-profile", width: 520, min: 420, max: 760 }}
      onClose={onClose}
      onSubmit={async (form) => {
        const input = readTaxProfileFields(form)
        await unwrap(
          editing
            ? editTaxProfileAction(editing.id, input)
            : addTaxProfileAction(input, crypto.randomUUID())
        )
        onClose()
        router.refresh()
      }}
    >
      <TaxProfileFields
        profile={editing ?? contact ?? {}}
        addresses={addresses}
        canChangeType={canChangeType}
      />
    </FormDialog>
  )
}
