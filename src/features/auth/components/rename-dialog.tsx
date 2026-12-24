import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { TextField } from "@/shared/components/form/text-field"

import { MAX_AUTHENTICATOR_NAME } from "../types/second-step"

/** For a two-step device or a passkey. Only a label, so it asks for no proof. */
export function RenameDialog({
  name,
  onClose,
  onSave,
}: {
  name: string
  onClose: () => void
  onSave: (name: string) => Promise<void>
}) {
  return (
    <FormDialog
      title={`Tukar nama ${name}`}
      description="Nama ini membantu anda membezakan peranti anda."
      submitLabel="Simpan"
      errorTitle="Nama tidak ditukar"
      onClose={onClose}
      onSubmit={(form) => onSave(String(form.get("name")))}
    >
      <TextField
        label="Nama"
        name="name"
        defaultValue={name}
        maxLength={MAX_AUTHENTICATOR_NAME}
        required
      />
    </FormDialog>
  )
}
