"use client"

import { useRef, useState } from "react"
import { ScanTextIcon } from "lucide-react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { DateField } from "@/shared/components/form/date-field"
import { FormSection } from "@/shared/components/form/form-section"
import { TextField } from "@/shared/components/form/text-field"
import { Button } from "@/shared/components/ui/button"
import { FieldDescription } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { inMalaysia } from "@/shared/lib/format-date"
import { formatSen } from "@/shared/lib/format-money"

import { readReceiptAction } from "../actions/receipt-actions"
import { categoryLabel } from "../lib/categories"
import { asInput, DETAIL_NAMES } from "../lib/receipt-details"
import { typedItemSen } from "../lib/receipt-items"
import type {
  Business,
  ReceiptInput,
  ReceiptItemInput,
  Task,
} from "../types/task"
import { DetailsField, readDetailsField } from "./details-field"
import { ItemsField, newRow } from "./items-field"
import { inRinggit } from "./payment-form"
import { PhotoField, readPhotoField } from "./photo-field"
import { ScanDialog } from "./scan-dialog"
import { readBusiness, SpentOnFields } from "./spent-on-fields"

type Scan = { url: string; cancel: () => void }

/** Undefined when the person stopped waiting. */
async function readPicture(
  picture: Blob,
  onScan: (scan: Scan | undefined) => void
) {
  const url = URL.createObjectURL(picture)
  try {
    return await Promise.race([
      unwrap(readReceiptAction(picture)),
      new Promise<undefined>((resolve) =>
        onScan({ url, cancel: () => resolve(undefined) })
      ),
    ])
  } finally {
    onScan(undefined)
    URL.revokeObjectURL(url)
  }
}

/** As if typed again, with the same picture. */
export const asReceiptInput = (receipt: Task) => ({
  title: receipt.title,
  category: receipt.category!,
  businessId: receipt.businessId,
  amount: inRinggit(receipt) ?? "",
  paidOn: receipt.paidOn!,
  items: (receipt.items ?? []).map(({ name, quantity, priceSen, code }) => ({
    name,
    quantity: String(quantity),
    price: inRinggit({ amountSen: priceSen }) ?? "",
    code,
  })),
  details: asInput(receipt.details),
})

/** Adds a receipt, or changes `receipt`. A picture can fill it in. */
export function ReceiptForm({
  receipt,
  readBy,
  businesses,
  businessId,
  description,
  onClose,
  onSave,
}: {
  receipt?: Task
  /** Whether AI can read its picture. */
  readBy?: string
  /** The reader's own, for one of their own receipts. */
  businesses: Business[]
  /** What a new one is for, to begin with. */
  businessId?: string
  description: string
  onClose: () => void
  onSave: (receipt: ReceiptInput) => Promise<void>
}) {
  const today = inMalaysia(new Date()).day
  const [amount, setAmount] = useState((receipt && inRinggit(receipt)) ?? "")
  const [rows, setRows] = useState(() =>
    receipt ? asReceiptInput(receipt).items.map(newRow) : []
  )
  // These keep their own value, so what was read replaces them whole.
  const [filled, setFilled] = useState({
    version: 0,
    // Without a name of its own, a receipt is called after its type.
    title:
      receipt?.category && receipt.title === categoryLabel(receipt.category)
        ? ""
        : (receipt?.title ?? ""),
    category: receipt?.category as string | undefined,
    businessId: receipt ? receipt.businessId : businessId,
    paidOn: receipt?.paidOn ?? today,
    details: asInput(receipt?.details ?? null),
  })
  const [isDetailed, setIsDetailed] = useState(false)
  const [isListing, setIsListing] = useState(false)
  const [report, setReport] = useState<{
    found: string[]
    missing: string[]
    warning: string
  }>()
  const [scan, setScan] = useState<Scan>()
  const { submit: read, isSubmitting: isReading, error } = useSubmit()
  const readButton = useRef<HTMLDivElement>(null)

  const itemsSen = rows.reduce((sum, row) => sum + (typedItemSen(row) ?? 0), 0)
  const amountSen = typedItemSen({ name: "", quantity: "1", price: amount })

  function readPhoto() {
    const form = readButton.current?.closest("form")
    void read(async () => {
      if (!form) {
        return
      }
      setReport(undefined)
      const chosen = await readPhotoField(new FormData(form))
      const picture =
        chosen ?? (await (await fetch(`/receipts/${receipt?.photoId}`)).blob())
      const draft = await readPicture(picture, setScan)
      if (!draft) {
        return
      }
      // What could not be read stays as it was typed.
      const typed = new FormData(form)
      const spentFor = readBusiness(typed)
      const keep = (name: string) => String(typed.get(name) ?? "")
      setAmount(draft.amount || keep("amount"))
      if (draft.items.length) {
        setRows(draft.items.map(newRow))
      }
      const typedDetails = readDetailsField(typed)
      const details = {
        ...typedDetails,
        ...(draft.details.taxes.length && { taxes: draft.details.taxes }),
      }
      for (const name of DETAIL_NAMES) {
        details[name] = draft.details[name] || typedDetails[name]
      }
      // Closed, unless something in it needs a look.
      setIsListing(Boolean(draft.warning && draft.items.length))
      setFilled(({ version }) => ({
        version: version + 1,
        title: draft.title || keep("title"),
        // It knows only what a household buys.
        category: (!spentFor && draft.category) || keep("category"),
        businessId: spentFor,
        paidOn: draft.paidOn || keep("paidOn"),
        details,
      }))
      const { items } = draft
      const { taxes } = draft.details
      const others = DETAIL_NAMES.filter((name) => draft.details[name]).length
      const basics = [
        ["jumlah", draft.amount],
        ...(spentFor ? [] : [["jenis", draft.category]]),
        ["kedai", draft.title],
        ["tarikh", draft.paidOn],
      ]
      setReport({
        warning: draft.warning,
        found: [
          ...basics.filter(([, value]) => value).map(([label]) => label),
          ...(items.length ? [`${items.length} barang`] : []),
          ...(taxes.length ? [`${taxes.length} cukai`] : []),
          ...(others ? [`${others} butiran lain`] : []),
        ],
        missing: [
          ...basics.filter(([, value]) => !value).map(([label]) => label),
          ...(items.length ? [] : ["barang"]),
        ],
      })
    })
  }

  return (
    <FormDialog
      title={receipt ? "Sunting resit" : "Tambah resit"}
      description={description}
      submitLabel="Simpan"
      errorTitle="Tidak direkod"
      sheet={{ id: "receipt", width: 580, min: 480, max: 860 }}
      onClose={onClose}
      onSubmit={async (form) =>
        onSave({
          title: String(form.get("title") ?? ""),
          category: String(form.get("category")),
          businessId: readBusiness(form),
          amount: String(form.get("amount")),
          paidOn: String(form.get("paidOn")),
          items: JSON.parse(String(form.get("items"))) as ReceiptItemInput[],
          details: readDetailsField(form),
          photo: await readPhotoField(form),
        })
      }
    >
      <PhotoField
        hasPhoto={Boolean(receipt?.photoId)}
        hint={
          readBy
            ? "AI boleh mengisi borang ini daripadanya, atau isi sendiri."
            : undefined
        }
      >
        {readBy ? (
          <div ref={readButton} className="flex flex-col items-start gap-2">
            <Button
              variant="outline"
              isDisabled={isReading}
              onPress={readPhoto}
            >
              <ScanTextIcon data-icon="inline-start" />
              {isReading ? "Membaca resit..." : "Baca resit"}
            </Button>
            <FieldDescription>
              Gambar dihantar kepada {readBy}, perkhidmatan AI, untuk dibaca.
            </FieldDescription>
          </div>
        ) : null}
      </PhotoField>
      {error ? (
        <ErrorBanner title="Tidak dibaca" message={messageForError(error)} />
      ) : null}
      <div aria-live="polite" className="empty:hidden">
        {report ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            {report.found.length ? `Diisi: ${report.found.join(", ")}. ` : ""}
            {report.missing.length
              ? `Tidak dapat dibaca: ${report.missing.join(", ")}. `
              : ""}
            {report.warning} Semak sebelum simpan.
          </p>
        ) : null}
      </div>
      <DialogPresence>
        {scan ? <ScanDialog url={scan.url} onCancel={scan.cancel} /> : null}
      </DialogPresence>
      <TextField
        label="Jumlah (RM)"
        name="amount"
        inputMode="decimal"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        placeholder="180.50"
        maxLength={12}
        required
      />
      <SpentOnFields
        key={`category-${filled.version}`}
        isBill={false}
        businesses={businesses}
        businessId={filled.businessId}
        category={filled.category}
      />
      <TextField
        key={`title-${filled.version}`}
        label="Kedai atau tujuan (pilihan)"
        name="title"
        defaultValue={filled.title}
        maxLength={200}
      />
      <DateField
        key={`paidOn-${filled.version}`}
        label="Tarikh"
        name="paidOn"
        defaultValue={filled.paidOn}
        max={today}
        required
      />
      <Input
        type="hidden"
        name="items"
        className="hidden"
        value={JSON.stringify(
          rows.map(({ name, quantity, price, code }) => ({
            name,
            quantity,
            price,
            code,
          }))
        )}
      />
      <FormSection
        label="Barang (pilihan)"
        summary={
          rows.length
            ? [`${rows.length} barang`, itemsSen && formatSen(itemsSen)]
                .filter(Boolean)
                .join(", ")
            : "Tiada"
        }
        isOpen={isListing}
        onOpenChange={setIsListing}
      >
        <ItemsField rows={rows} onChange={setRows} hasCodes={isDetailed} />
        {itemsSen ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground">
              Jumlah barang{" "}
              <span className="text-foreground tabular-nums">
                {formatSen(itemsSen)}
              </span>
              {amountSen && amountSen !== itemsSen
                ? `. Beza ${formatSen(Math.abs(amountSen - itemsSen))} dengan jumlah resit, mungkin cukai, diskaun atau bundaran.`
                : ""}
            </p>
            {amountSen ? null : (
              <Button
                variant="outline"
                size="sm"
                onPress={() =>
                  setAmount(inRinggit({ amountSen: itemsSen }) ?? "")
                }
              >
                Guna sebagai jumlah resit
              </Button>
            )}
          </div>
        ) : null}
      </FormSection>
      <DetailsField
        key={`details-${filled.version}`}
        values={filled.details}
        isOpen={isDetailed}
        onOpenChange={setIsDetailed}
      />
    </FormDialog>
  )
}
