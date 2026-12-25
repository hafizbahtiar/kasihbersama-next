"use client"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { FieldDescription } from "@/shared/components/ui/field"
import { formatDay, inMalaysia } from "@/shared/lib/format-date"

import {
  BILL_CATEGORIES,
  categoryLabel,
  RECEIPT_CATEGORIES,
} from "../lib/categories"
import { nextDueOn } from "../lib/repeat"
import type { ReceiptInput, Task } from "../types/task"
import { PhotoField, readPhotoField } from "./photo-field"

/** Adds a receipt, records that `task` was paid, or changes either later. */
export function PaymentForm({
  task,
  description,
  onClose,
  onSave,
}: {
  /** A bill to pay, or a payment to change. */
  task?: Task
  description: string
  onClose: () => void
  onSave: (payment: ReceiptInput) => Promise<void>
}) {
  const today = inMalaysia(new Date()).day
  const isReceipt = !task || task.isReceipt
  const isPaying = task && !task.paidOn
  const next = task && nextDueOn(task, today)
  // Without a name of its own, a receipt is called after its type.
  const name =
    task?.category && task.title === categoryLabel(task.category)
      ? undefined
      : task?.title

  return (
    <FormDialog
      title={isReceipt ? (task ? "Sunting resit" : "Tambah resit") : task.title}
      description={description}
      submitLabel={isPaying ? "Rekod bayaran" : "Simpan"}
      errorTitle="Tidak direkod"
      onClose={onClose}
      onSubmit={async (form) =>
        onSave({
          title: String(form.get("title") ?? ""),
          category: String(form.get("category") ?? task?.category),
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
        defaultValue={task && inRinggit(task)}
        placeholder="180.50"
        maxLength={12}
        required
      />
      {isPaying ? null : (
        <ChoiceField
          label="Jenis"
          name="category"
          defaultValue={task?.category ?? "groceries"}
          options={isReceipt ? RECEIPT_CATEGORIES : BILL_CATEGORIES}
        />
      )}
      {isReceipt ? (
        <TextField
          label="Kedai atau tujuan (pilihan)"
          name="title"
          defaultValue={name}
          maxLength={200}
        />
      ) : null}
      <DateField
        label={isReceipt ? "Tarikh" : "Tarikh bayar"}
        name="paidOn"
        defaultValue={task?.paidOn ?? today}
        max={today}
        required
      />
      <PhotoField hasPhoto={Boolean(task?.photoId)} />
      {next ? (
        <FieldDescription>Bil seterusnya: {formatDay(next)}</FieldDescription>
      ) : null}
    </FormDialog>
  )
}

export const inRinggit = ({ amountSen }: Pick<Task, "amountSen">) =>
  amountSen === null ? undefined : (amountSen / 100).toFixed(2)
