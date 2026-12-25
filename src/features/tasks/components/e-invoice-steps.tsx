"use client"

import { StatusChip } from "@/shared/components/feedback/status-chip"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { formatTime } from "@/shared/lib/days"
import { formatDay, inMalaysia } from "@/shared/lib/format-date"

import {
  ASK_REMINDER,
  lastDayToAsk,
  rejectUntil,
  stepOf,
} from "../lib/e-invoice"
import type { EInvoiceStep, Task } from "../types/task"
import { EInvoiceChip } from "./e-invoice-chip"

/** Where this receipt's e-invoice is, and what to do next. */
export function EInvoiceSteps({
  payment,
  isShared,
  isBusy,
  onStep,
}: {
  payment: Task
  /** In a circle, only whoever added it is reminded. */
  isShared: boolean
  isBusy: boolean
  /** Undefined when they may not. */
  onStep?: (step: EInvoiceStep) => void
}) {
  const step = stepOf(payment)
  const { day: today, time } = inMalaysia(new Date())
  const lastDay = lastDayToAsk(payment.paidOn!)
  const canAsk = today <= lastDay
  if (!step && (!canAsk || !onStep)) {
    return null
  }
  const at = payment.details?.eInvoiceAt
  const until = at && rejectUntil(at)
  const isFinal = Boolean(until && until < `${today}T${time}`)

  return (
    <section
      aria-label="e-Invois"
      className="space-y-3 rounded-lg border p-3 text-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">e-Invois</h3>
        {step ? (
          <EInvoiceChip payment={payment} today={today} />
        ) : (
          <StatusChip label="Pilihan" />
        )}
      </div>
      <p className="text-muted-foreground">
        {!step
          ? `Perlukannya untuk cukai atau tuntutan? Minta daripada penjual selewat-lewatnya ${formatDay(lastDay)}. Kedai kecil mungkin belum wajib mengeluarkannya.`
          : step === "wanted"
            ? canAsk
              ? `Beri maklumat anda kepada penjual selewat-lewatnya ${formatDay(lastDay)}. Loceng mengingatkan ${isShared ? "orang yang menambah resit ini" : "anda"} ${ASK_REMINDER} hari sebelumnya.`
              : `Tempoh meminta tamat pada ${formatDay(lastDay)}. Penjual boleh menolak.`
            : step === "asked"
              ? "Apabila e-Invois sampai, semak nama, TIN atau MyKad, dan jumlahnya."
              : isFinal
                ? "Tempoh 72 jam untuk menolaknya sudah tamat. Jika ada kesilapan, minta penjual keluarkan nota kredit, debit atau bayaran balik."
                : until
                  ? `Jika ada kesilapan, minta penolakan di Portal MyInvois sebelum ${formatDay(until.slice(0, 10))}, ${formatTime(until.slice(11))}.`
                  : "Jika ada kesilapan, minta penolakan di Portal MyInvois dalam 72 jam selepas LHDN mengesahkannya. Isi masa pengesahan itu dalam Sunting untuk melihat tarikh akhirnya."}
      </p>
      <div className="flex flex-wrap gap-2 empty:hidden">
        {onStep && !step ? (
          <Button
            variant="outline"
            size="sm"
            isDisabled={isBusy}
            onPress={() => onStep("wanted")}
          >
            Ingatkan untuk minta
          </Button>
        ) : null}
        {step === "wanted" ? (
          <LinkButton href="/profile?tab=einvoice" variant="outline" size="sm">
            Maklumat saya
          </LinkButton>
        ) : null}
        {onStep && (!step || step === "wanted") ? (
          <Button
            variant="outline"
            size="sm"
            isDisabled={isBusy}
            onPress={() => onStep("asked")}
          >
            Sudah diminta
          </Button>
        ) : null}
        {onStep && step === "asked" ? (
          <Button
            variant="outline"
            size="sm"
            isDisabled={isBusy}
            onPress={() => onStep("received")}
          >
            Sudah diterima
          </Button>
        ) : null}
        {step === "received" && !isFinal ? (
          <LinkButton
            href="https://myinvois.hasil.gov.my"
            target="_blank"
            rel="noreferrer"
            variant="outline"
            size="sm"
          >
            Portal MyInvois
          </LinkButton>
        ) : null}
      </div>
    </section>
  )
}
