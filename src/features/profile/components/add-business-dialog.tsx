"use client"

import { useRouter } from "next/navigation"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { TextField } from "@/shared/components/form/text-field"
import { unwrap } from "@/shared/lib/action-result"

import { addTaxProfileAction } from "../actions/tax-profile-actions"
import { businessPath } from "../lib/business-pages"

/** Only its name: the rest is needed for an e-invoice, and can wait. */
export function AddBusinessDialog({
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
          title="Tambah perniagaan"
          description="Hanya anda melihatnya. TIN dan nombor SSM boleh diisi kemudian."
          submitLabel="Tambah"
          errorTitle="Tidak ditambah"
          onClose={onClose}
          onSubmit={async (form) => {
            const id = crypto.randomUUID()
            await unwrap(
              addTaxProfileAction(
                {
                  idType: "BRN",
                  name: String(form.get("name")),
                  idNumber: "",
                  tin: "",
                  sstNo: "",
                  email: "",
                  phone: "",
                  addressId: "",
                },
                id
              )
            )
            onClose()
            router.push(businessPath(id))
            // The sidebar lists it too.
            router.refresh()
          }}
        >
          <TextField
            label="Nama perniagaan"
            name="name"
            maxLength={300}
            required
          />
        </FormDialog>
      ) : null}
    </DialogPresence>
  )
}
