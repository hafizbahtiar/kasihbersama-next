"use client"

import { useId } from "react"
import { ChevronRightIcon } from "lucide-react"

import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { TimeField } from "@/shared/components/form/time-field"
import { Button } from "@/shared/components/ui/button"
import { inMalaysia } from "@/shared/lib/format-date"
import { cn } from "@/shared/lib/utils"

import { EINVOICE_STEPS } from "../lib/e-invoice"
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

/**
 * What an e-invoice holds besides the total. Closed, it still sends what it
 * has, so closing it loses nothing.
 */
export function DetailsField({
  values,
  isOpen,
  onOpenChange,
}: {
  values: ReceiptDetailsInput
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const id = useId()
  const field = (name: (typeof DETAIL_NAMES)[number]) => ({
    name: PREFIX + name,
    defaultValue: values[name],
  })
  const money = { inputMode: "decimal", maxLength: 12 } as const

  return (
    <div className="flex flex-col gap-4">
      <Button
        variant="outline"
        className="self-start"
        aria-expanded={isOpen}
        aria-controls={id}
        onPress={() => onOpenChange(!isOpen)}
      >
        <ChevronRightIcon
          data-icon="inline-start"
          className={cn("transition-transform", isOpen && "rotate-90")}
        />
        Butiran e-Invois (pilihan)
      </Button>
      <div
        id={id}
        role="group"
        aria-label="Butiran e-Invois"
        className={cn(
          !isOpen && "hidden",
          isOpen && "grid",
          "grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] items-start gap-4"
        )}
      >
        <TextField
          label="Nama syarikat penjual"
          maxLength={300}
          {...field("sellerName")}
        />
        <TextField
          label="TIN penjual"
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
        <div className="col-span-full">
          <TextField
            label="Pautan e-Invois"
            description="Imbas kod QR LHDN pada resit dengan kamera, kemudian tampal pautannya di sini."
            placeholder="https://myinvois.hasil.gov.my/..."
            inputMode="url"
            maxLength={300}
            {...field("eInvoiceLink")}
          />
        </div>
        <ChoiceField
          label="Status e-Invois"
          {...field("eInvoiceStep")}
          defaultValue={values.eInvoiceStep || NONE}
          options={[{ value: NONE, label: "Tidak perlu" }, ...EINVOICE_STEPS]}
        />
        <DateField
          label="Tarikh disahkan LHDN"
          max={inMalaysia(new Date()).day}
          {...field("eInvoiceDay")}
        />
        <TimeField label="Masa disahkan LHDN" {...field("eInvoiceTime")} />
      </div>
    </div>
  )
}
