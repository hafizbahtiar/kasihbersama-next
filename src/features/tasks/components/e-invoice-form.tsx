"use client"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { TimeField } from "@/shared/components/form/time-field"
import { inMalaysia } from "@/shared/lib/format-date"

import type { ReceiptDetailsInput } from "../types/task"

type Received = Pick<
  ReceiptDetailsInput,
  "eInvoiceLink" | "eInvoiceDay" | "eInvoiceTime"
>

/** What an e-invoice that arrived says of itself, typed by hand. */
export function EInvoiceForm({
  values,
  onClose,
  onSave,
}: {
  values: Received
  onClose: () => void
  onSave: (received: Received) => Promise<void>
}) {
  return (
    <FormDialog
      title="e-Invois yang diterima"
      description="Semuanya pilihan. Dengan masa pengesahan, kami kira had 72 jam untuk menolaknya."
      submitLabel="Simpan"
      errorTitle="Tidak disimpan"
      onClose={onClose}
      onSubmit={async (form) =>
        onSave({
          eInvoiceLink: String(form.get("link") ?? ""),
          eInvoiceDay: String(form.get("day") ?? ""),
          eInvoiceTime: String(form.get("time") ?? ""),
        })
      }
    >
      <DateField
        label="Tarikh disahkan LHDN"
        name="day"
        defaultValue={values.eInvoiceDay}
        max={inMalaysia(new Date()).day}
      />
      <TimeField
        label="Masa disahkan LHDN"
        name="time"
        defaultValue={values.eInvoiceTime}
      />
      <TextField
        label="Pautan LHDN"
        name="link"
        defaultValue={values.eInvoiceLink}
        placeholder="https://myinvois.hasil.gov.my/..."
        inputMode="url"
        maxLength={300}
      />
    </FormDialog>
  )
}
