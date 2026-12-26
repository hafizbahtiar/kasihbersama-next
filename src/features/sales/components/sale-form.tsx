"use client"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { DateField } from "@/shared/components/form/date-field"
import { SearchField } from "@/shared/components/form/search-field"
import { TextField } from "@/shared/components/form/text-field"
import { inMalaysia } from "@/shared/lib/format-date"
import { formatPhone } from "@/shared/lib/format-phone"

import type { Sale, SaleInput } from "../types/sale"

/** Adds what was sold, or changes `sale`. */
export function SaleForm({
  sale,
  businessName,
  customers,
  onClose,
  onSave,
}: {
  sale?: Sale
  businessName: string
  /** Those of that business. */
  customers: { id: string; name: string; phone: string | null }[]
  onClose: () => void
  onSave: (input: SaleInput) => Promise<void>
}) {
  const today = inMalaysia(new Date()).day
  return (
    <FormDialog
      title={sale ? "Sunting jualan" : "Tambah jualan"}
      description={`${businessName}. Hanya anda boleh melihatnya.`}
      submitLabel="Simpan"
      errorTitle="Tidak direkod"
      onClose={onClose}
      onSubmit={(form) =>
        onSave({
          amount: String(form.get("amount")),
          soldOn: String(form.get("soldOn")),
          note: String(form.get("note")),
          customerId: String(form.get("customerId") ?? ""),
        })
      }
    >
      <TextField
        label="Jumlah (RM)"
        name="amount"
        inputMode="decimal"
        defaultValue={sale ? (sale.amountSen / 100).toFixed(2) : ""}
        placeholder="640.00"
        description="Satu jumlah sehari atau seminggu sudah cukup."
        maxLength={12}
        required
      />
      <DateField
        label="Tarikh"
        name="soldOn"
        defaultValue={sale?.soldOn ?? today}
        max={today}
        required
      />
      {customers.length ? (
        <SearchField
          label="Pelanggan (pilihan)"
          name="customerId"
          defaultValue={sale?.customerId ?? undefined}
          placeholder="Cari nama atau telefon"
          options={customers.map(({ id, name, phone }) => ({
            value: id,
            // The number tells two of the same name apart.
            label: phone ? `${name}, ${formatPhone(phone)}` : name,
          }))}
        />
      ) : null}
      <TextField
        label="Nota (pilihan)"
        name="note"
        defaultValue={sale?.note ?? ""}
        maxLength={200}
      />
    </FormDialog>
  )
}
