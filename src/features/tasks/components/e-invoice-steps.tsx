"use client"

import { BellIcon, CopyIcon, ExternalLinkIcon, QrCodeIcon } from "lucide-react"

import { StatusChip } from "@/shared/components/feedback/status-chip"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { formatTime } from "@/shared/lib/days"
import { formatDay, inMalaysia } from "@/shared/lib/format-date"

import { lastDayToAsk, rejectUntil, stepOf } from "../lib/e-invoice"
import { eInvoiceLink } from "../lib/receipt-details"
import type { EInvoiceStep, Task } from "../types/task"
import { EInvoiceChip } from "./e-invoice-chip"

export type EInvoiceActions = {
  /** Null when they no longer want one. */
  onStep: (step: EInvoiceStep | null) => void
  onScan: () => void
  onCopy: () => void
  onType: () => void
}

/** Where this receipt's e-invoice is, and the one thing to do next. */
export function EInvoiceSteps({
  payment,
  isShared,
  isBusy,
  actions,
}: {
  payment: Task
  /** In a circle, only whoever added it is reminded. */
  isShared: boolean
  isBusy: boolean
  /** Undefined when they may not. */
  actions?: EInvoiceActions
}) {
  const step = stepOf(payment)
  const { day: today, time } = inMalaysia(new Date())
  const lastDay = lastDayToAsk(payment.paidOn!)
  const canAsk = today <= lastDay
  if (!step && (!canAsk || !actions)) {
    return null
  }
  const link = payment.details?.eInvoice
  const at = payment.details?.eInvoiceAt
  const until = at && rejectUntil(at)
  const isFinal = Boolean(until && until < `${today}T${time}`)
  const scan = (
    <Button isDisabled={isBusy} onPress={actions?.onScan}>
      <QrCodeIcon data-icon="inline-start" />
      {step === "asked" ? "Imbas QR e-Invois" : "Imbas QR pada resit"}
    </Button>
  )
  const copy = (
    <Button variant="outline" onPress={actions?.onCopy}>
      <CopyIcon data-icon="inline-start" />
      Salin maklumat saya
    </Button>
  )
  const mark = (to: EInvoiceStep | null, label: string) => (
    <Button
      variant={to ? "outline" : "ghost"}
      isDisabled={isBusy}
      onPress={() => actions?.onStep(to)}
    >
      {to === "wanted" ? <BellIcon data-icon="inline-start" /> : null}
      {label}
    </Button>
  )

  return (
    <section
      aria-label="e-Invois"
      className="space-y-3 rounded-lg border p-3 text-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">{step ? "e-Invois" : "Perlu e-Invois?"}</h3>
        {step ? (
          <EInvoiceChip payment={payment} today={today} />
        ) : (
          <StatusChip label="Pilihan" />
        )}
      </div>
      <p className="text-muted-foreground">
        {!step
          ? `Hanya jika anda mahu tuntut cukai atau majikan memintanya. Minta daripada kedai selewat-lewatnya ${formatDay(lastDay)}. Kedai kecil mungkin belum wajib mengeluarkannya.`
          : step === "wanted"
            ? canAsk
              ? `Minta daripada kedai selewat-lewatnya ${formatDay(lastDay)}. Loceng akan mengingatkan ${isShared ? "orang yang menambah resit ini" : "anda"}.`
              : `Tempoh meminta tamat pada ${formatDay(lastDay)}. Kedai boleh menolak.`
            : step === "asked"
              ? "Tunggu kedai menghantarnya, biasanya melalui e-mel. Kemudian semak nama anda, TIN atau MyKad, dan jumlahnya."
              : isFinal
                ? "Tempoh 72 jam untuk menolaknya sudah tamat. Jika ada kesilapan, minta kedai keluarkan nota kredit, debit atau bayaran balik."
                : until
                  ? `Jika ada kesilapan, minta penolakan di Portal MyInvois sebelum ${formatDay(until.slice(0, 10))}, ${formatTime(until.slice(11))}.`
                  : "Semak nama anda dan jumlahnya. Jika salah, minta penolakan di Portal MyInvois dalam 72 jam selepas LHDN mengesahkannya."}
      </p>
      <div className="flex flex-col gap-2 empty:hidden">
        {!actions ? null : !step ? (
          <>
            {scan}
            {copy}
            {mark("wanted", "Ingatkan saya")}
          </>
        ) : step === "wanted" ? (
          <>
            {scan}
            {copy}
            {mark("asked", "Sudah minta")}
            {mark(null, "Tidak perlu lagi")}
          </>
        ) : step === "asked" ? (
          <>
            {scan}
            {mark("received", "Sudah terima")}
            {mark(null, "Tidak perlu lagi")}
          </>
        ) : null}
        {step === "received" && link ? (
          <LinkButton
            href={eInvoiceLink(link)}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLinkIcon data-icon="inline-start" />
            Buka e-Invois
          </LinkButton>
        ) : null}
        {step === "received" && !isFinal ? (
          <LinkButton
            href="https://myinvois.hasil.gov.my"
            target="_blank"
            rel="noreferrer"
            variant="outline"
          >
            Portal MyInvois
          </LinkButton>
        ) : null}
        {step === "received" && actions ? (
          <>
            <Button
              variant="ghost"
              isDisabled={isBusy}
              onPress={actions.onType}
            >
              {at ? "Tukar masa pengesahan" : "Isi masa pengesahan"}
            </Button>
            {/* Not while it holds what was scanned or typed. */}
            {link || at ? null : mark("asked", "Belum terima")}
          </>
        ) : null}
      </div>
    </section>
  )
}
