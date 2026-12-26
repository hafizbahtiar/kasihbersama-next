"use client"

import { useEffect, useState } from "react"
import {
  MessageCircleIcon,
  PencilIcon,
  PhoneIcon,
  Trash2Icon,
} from "lucide-react"

import { formatAddress } from "@/features/system/lib/address"
import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { formatDay } from "@/shared/lib/format-date"
import { formatSen } from "@/shared/lib/format-money"
import { formatPhone } from "@/shared/lib/format-phone"

import { listPurchasesAction } from "../actions/customer-actions"
import { whatsappLink } from "../lib/whatsapp"
import type { ListedCustomer, Purchase } from "../types/customer"

/** How to reach one customer, and what they bought, fetched when opened. */
export function CustomerDetails({
  customer,
  onClose,
  onEdit,
  onRemove,
}: {
  customer: ListedCustomer
  onClose: () => void
  onEdit: () => void
  onRemove: () => void
}) {
  const {
    id,
    name,
    phone,
    line,
    postcode,
    city,
    state,
    note,
    purchases,
    spentSen,
  } = customer
  const [bought, setBought] = useState<Purchase[]>()
  const [error, setError] = useState<string>()
  useEffect(() => {
    if (!purchases) {
      return
    }
    let isShown = true
    unwrap(listPurchasesAction(id)).then(
      (list) => isShown && setBought(list),
      (cause) => isShown && setError(messageForError(cause))
    )
    return () => {
      isShown = false
    }
  }, [id, purchases])
  const whatsapp = phone ? whatsappLink(phone) : undefined
  const address =
    line && postcode && city && state
      ? formatAddress({ line, postcode, city, state })
      : null
  const facts = [
    ["Telefon", phone && formatPhone(phone)],
    ["Alamat", address],
    ["Nota", note],
  ].filter(([, value]) => value)

  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={onClose}
      title={name}
      description="Hanya anda boleh melihatnya."
      footer={
        <>
          <Button variant="destructive" onPress={onRemove}>
            <Trash2Icon data-icon="inline-start" />
            Buang
          </Button>
          <Button variant="outline" onPress={onEdit}>
            <PencilIcon data-icon="inline-start" />
            Sunting
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {phone ? (
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`tel:${phone}`} variant="outline" size="sm">
              <PhoneIcon data-icon="inline-start" />
              Telefon
            </LinkButton>
            {whatsapp ? (
              <LinkButton
                href={whatsapp}
                target="_blank"
                rel="noreferrer noopener"
                variant="outline"
                size="sm"
              >
                <MessageCircleIcon data-icon="inline-start" />
                WhatsApp
              </LinkButton>
            ) : null}
          </div>
        ) : null}
        {facts.length ? (
          <dl className="space-y-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="wrap-anywhere whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {purchases ? (
          <div className="border-t pt-4">
            <div className="flex justify-between gap-3 font-medium">
              <h3>{purchases} belian</h3>
              <span className="tabular-nums">{formatSen(spentSen)}</span>
            </div>
            {error ? (
              <p role="alert" className="pt-2 text-destructive">
                {error}
              </p>
            ) : bought ? (
              <ul aria-label="Belian" className="divide-y">
                {bought.map((sale) => (
                  <li key={sale.id} className="flex justify-between gap-3 py-2">
                    <span className="min-w-0 wrap-anywhere">
                      {formatDay(sale.soldOn)}
                      {sale.note ? (
                        <span className="block text-muted-foreground">
                          {sale.note}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatSen(sale.amountSen)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pt-2 text-muted-foreground">Memuatkan...</p>
            )}
            {bought && bought.length < purchases ? (
              <p className="pt-2 text-muted-foreground">
                {bought.length} belian terbaharu dipaparkan.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="border-t pt-4 text-muted-foreground">
            Belum ada belian. Pilih pelanggan ini semasa menambah jualan.
          </p>
        )}
      </div>
    </ResponsiveDialog>
  )
}
