import {
  StatusChip,
  type StatusTone,
} from "@/shared/components/feedback/status-chip"

import { EINVOICE_STEPS, lastDayToAsk, stepOf } from "../lib/e-invoice"
import type { EInvoiceStep, Task } from "../types/task"

const TONES: Record<EInvoiceStep, StatusTone> = {
  wanted: "attention",
  asked: "attention",
  received: "positive",
}

export function EInvoiceChip({
  payment,
  today,
}: {
  payment: Task
  today: string
}) {
  const step = stepOf(payment)
  if (!step) {
    return null
  }
  return step === "wanted" && today > lastDayToAsk(payment.paidOn!) ? (
    <StatusChip label="Tempoh tamat" />
  ) : (
    <StatusChip
      tone={TONES[step]}
      label={EINVOICE_STEPS.find(({ value }) => value === step)!.label}
    />
  )
}
