"use client"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { FieldDescription } from "@/shared/components/ui/field"
import { formatDay, inMalaysia } from "@/shared/lib/format-date"

import { BILL_CATEGORIES } from "../lib/categories"
import { nextDueOn } from "../lib/repeat"
import type { ReceiptInput, Task } from "../types/task"
import { PhotoField, readPhotoField } from "./photo-field"

/** Records that `bill` was paid, or corrects that later. */
export function PaymentForm({
  bill,
  description,
  onClose,
  onSave,
}: {
  bill: Task
  description: string
  onClose: () => void
  onSave: (payment: ReceiptInput) => Promise<void>
}) {
  const today = inMalaysia(new Date()).day
  const isPaying = !bill.paidOn
  const next = nextDueOn(bill, today)

  return (
    <FormDialog
      title={bill.title}
      description={description}
      submitLabel={isPaying ? "Rekod bayaran" : "Simpan"}
      errorTitle="Tidak direkod"
      onClose={onClose}
      onSubmit={async (form) =>
        onSave({
          title: bill.title,
          category: String(form.get("category") ?? bill.category),
          amount: String(form.get("amount")),
          paidOn: String(form.get("paidOn")),
          photo: await readPhotoField(form),
        })
      }
    >
      <TextField
        label="Jumlah (RM)"
        name="amount"
        inputMode="decimal"
        defaultValue={inRinggit(bill)}
        placeholder="180.50"
        maxLength={12}
        required
      />
      {isPaying ? null : (
        <ChoiceField
          label="Jenis"
          name="category"
          defaultValue={bill.category ?? "other_bill"}
          options={BILL_CATEGORIES}
        />
      )}
      <DateField
        label="Tarikh bayar"
        name="paidOn"
        defaultValue={bill.paidOn ?? today}
        max={today}
        required
      />
      <PhotoField hasPhoto={Boolean(bill.photoId)} />
      {next ? (
        <FieldDescription>Bil seterusnya: {formatDay(next)}</FieldDescription>
      ) : null}
    </FormDialog>
  )
}

export const inRinggit = ({ amountSen }: Pick<Task, "amountSen">) =>
  amountSen === null ? undefined : (amountSen / 100).toFixed(2)
