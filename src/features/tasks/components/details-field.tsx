"use client"

import { ChoiceField } from "@/shared/components/form/choice-field"
import { FormSection } from "@/shared/components/form/form-section"
import { TextField } from "@/shared/components/form/text-field"
import { TimeField } from "@/shared/components/form/time-field"
import { Input } from "@/shared/components/ui/input"

import { PAYMENT_MODES } from "../lib/lhdn-codes"
import { DETAIL_NAMES, NO_DETAILS } from "../lib/receipt-details"
import type { ReceiptDetailsInput } from "../types/task"
import { TaxesField } from "./taxes-field"

/** Apart from the receipt's own fields. */
const PREFIX = "details."
const TAXES = `${PREFIX}taxes`
/** A choice cannot be empty. */
const NONE = "none"

export function readDetailsField(form: FormData): ReceiptDetailsInput {
  const details: ReceiptDetailsInput = {
    ...NO_DETAILS,
    taxes: JSON.parse(String(form.get(TAXES) ?? "[]")),
  }
  for (const name of DETAIL_NAMES) {
    const value = String(form.get(PREFIX + name) ?? "")
    details[name] = value === NONE ? "" : value
  }
  return details
}

/** Shown on the saved receipt instead, and only carried along here. */
const E_INVOICE = [
  "eInvoiceLink",
  "eInvoiceStep",
  "eInvoiceDay",
  "eInvoiceTime",
] as const

/** What a receipt prints besides its total and items. */
export function DetailsField({
  values,
  isOpen,
  onOpenChange,
}: {
  values: ReceiptDetailsInput
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const field = (name: (typeof DETAIL_NAMES)[number]) => ({
    name: PREFIX + name,
    defaultValue: values[name],
  })
  const money = { inputMode: "decimal", maxLength: 12 } as const
  const filled =
    DETAIL_NAMES.filter(
      (name) => values[name] && !E_INVOICE.some((each) => each === name)
    ).length + values.taxes.length

  return (
    <FormSection
      label="Butiran lain (pilihan)"
      summary={filled ? `${filled} diisi` : "Cukai, no. resit"}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      {E_INVOICE.map((name) => (
        <Input key={name} type="hidden" className="hidden" {...field(name)} />
      ))}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] items-start gap-4">
        <TextField label="No. resit" maxLength={50} {...field("number")} />
        <TimeField label="Masa" {...field("time")} />
        <ChoiceField
          label="Cara bayar"
          {...field("paidWith")}
          defaultValue={values.paidWith || NONE}
          options={[
            { value: NONE, label: "Tidak dinyatakan" },
            ...PAYMENT_MODES,
          ]}
        />
        <TextField label="Diskaun (RM)" {...money} {...field("discount")} />
        <TextField
          label="Caj perkhidmatan (RM)"
          {...money}
          {...field("serviceCharge")}
        />
        <TextField
          label="Bundaran (RM)"
          placeholder="-0.02"
          maxLength={12}
          {...field("rounding")}
        />
        <div className="col-span-full">
          <TaxesField name={TAXES} defaultValue={values.taxes} />
        </div>
        <p className="col-span-full text-sm font-medium">Syarikat kedai</p>
        <TextField
          label="Nama syarikat"
          maxLength={300}
          {...field("sellerName")}
        />
        <TextField
          label="TIN kedai"
          placeholder="C2584563200"
          maxLength={20}
          {...field("sellerTin")}
        />
        <TextField
          label="No. pendaftaran (SSM)"
          placeholder="202001234567"
          maxLength={30}
          {...field("sellerRegNo")}
        />
        <TextField label="No. SST" maxLength={40} {...field("sellerSstNo")} />
      </div>
    </FormSection>
  )
}
