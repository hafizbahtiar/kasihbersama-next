"use client"

import Image from "next/image"
import { PencilIcon, Trash2Icon } from "lucide-react"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button } from "@/shared/components/ui/button"
import { formatDay } from "@/shared/lib/format-date"
import { formatSen } from "@/shared/lib/format-money"

import { categoryLabel } from "../lib/categories"
import type { Task } from "../types/task"

/** One payment with its picture, which a table has no room for. */
export function PaymentDetails({
  payment,
  recordedBy,
  onClose,
  onEdit,
  onRemove,
}: {
  payment: Task
  recordedBy?: string
  onClose: () => void
  /** Undefined when they may not. */
  onEdit?: () => void
  onRemove?: () => void
}) {
  const { title, amountSen, category, paidOn, photoId } = payment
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
