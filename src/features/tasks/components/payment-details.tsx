"use client"

import { useState } from "react"
import Image from "next/image"
import { PencilIcon, Trash2Icon } from "lucide-react"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { FormSection } from "@/shared/components/form/form-section"
import { Button } from "@/shared/components/ui/button"
import { formatDay } from "@/shared/lib/format-date"
import { formatSen } from "@/shared/lib/format-money"

import { categoryLabel } from "../lib/categories"
import { codeLabel, ITEM_CODES } from "../lib/lhdn-codes"
import { describeDetails } from "../lib/receipt-details"
import { itemSen } from "../lib/receipt-items"
import type { Task } from "../types/task"
import { EInvoiceSteps, type EInvoiceActions } from "./e-invoice-steps"

/** One payment with its picture, which a table has no room for. */
export function PaymentDetails({
  payment,
  recordedBy,
  isBusy,
  eInvoice,
  onClose,
  onEdit,
  onRemove,
}: {
  payment: Task
  recordedBy?: string
  isBusy: boolean
  /** Undefined when they may not. */
  eInvoice?: EInvoiceActions
  onClose: () => void
  /** Undefined when they may not. */
  onEdit?: () => void
  onRemove?: () => void
}) {
  const { title, amountSen, category, paidOn, photoId, items, details } =
    payment
  const rows = details ? describeDetails(details) : []
  const [isListing, setIsListing] = useState(false)
  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={onClose}
      title={title}
      description={`${categoryLabel(category!)}, ${formatDay(paidOn!)}`}
      footer={
        onEdit || onRemove ? (
          <>
            {onRemove ? (
              <Button variant="destructive" onPress={onRemove}>
                <Trash2Icon data-icon="inline-start" />
                Buang
              </Button>
            ) : null}
            {onEdit ? (
              <Button variant="outline" onPress={onEdit}>
                <PencilIcon data-icon="inline-start" />
                Sunting
              </Button>
            ) : null}
          </>
        ) : (
          <Button variant="outline" onPress={onClose}>
            Tutup
          </Button>
        )
      }
    >
      <div className="space-y-3">
        <p className="text-2xl font-semibold tabular-nums">
          {formatSen(amountSen!)}
        </p>
        {recordedBy ? (
          <p className="text-sm wrap-anywhere text-muted-foreground">
            Direkod oleh {recordedBy}
          </p>
        ) : null}
        {payment.isReceipt ? (
          <EInvoiceSteps
            payment={payment}
            isShared={recordedBy !== undefined}
            isBusy={isBusy}
            actions={eInvoice}
          />
        ) : null}
        {items || rows.length ? (
          <FormSection
            label="Barang dan butiran"
            summary={
              items ? `${items.length} barang` : `${rows.length} butiran`
            }
            isOpen={isListing}
            onOpenChange={setIsListing}
          >
            {items ? (
              <ul aria-label="Barang" className="divide-y text-sm">
                {items.map((item, index) => {
                  const total = itemSen(item)
                  return (
                    <li key={index} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0 wrap-anywhere">
                        {item.name}
                        {item.priceSen === null ||
                        item.quantity === 1 ? null : (
                          <span className="block text-muted-foreground tabular-nums">
                            {item.quantity} x {formatSen(item.priceSen)}
                          </span>
                        )}
                        {item.priceSen === null && item.quantity !== 1 ? (
                          <span className="block text-muted-foreground tabular-nums">
                            Kuantiti {item.quantity}
                          </span>
                        ) : null}
                        {item.code ? (
                          <span className="block text-muted-foreground">
                            {item.code} {codeLabel(ITEM_CODES, item.code)}
                          </span>
                        ) : null}
                      </span>
                      {total === null ? null : (
                        <span className="shrink-0 tabular-nums">
                          {formatSen(total)}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : null}
            {rows.length ? (
              <dl className="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm [&_dd]:wrap-anywhere [&_dt]:text-muted-foreground">
                {rows.map(([label, value], index) => (
                  <div key={index} className="contents">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </FormSection>
        ) : null}
        {photoId ? (
          // Opened on its own, a phone can zoom in on it.
          <a
            href={`/receipts/${photoId}`}
            target="_blank"
            rel="noreferrer"
            className="block rounded-lg bg-muted p-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {/* Only this person may see it, so nothing may resize it for all. */}
            <Image
              unoptimized
              src={`/receipts/${photoId}`}
              alt={`Resit ${title}. Tekan untuk buka gambar penuh.`}
              width={1200}
              height={1600}
              className="mx-auto h-auto max-h-96 w-auto max-w-full rounded-md object-contain"
            />
          </a>
        ) : null}
      </div>
    </ResponsiveDialog>
  )
}
