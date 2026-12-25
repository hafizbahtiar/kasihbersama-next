import { addDays } from "../../../shared/lib/days.ts"
import type { EInvoiceStep, Task } from "../types/task.ts"
import { monthAfter } from "./payments.ts"

/**
 * What a buyer does, by LHDN's e-Invoice Specific Guideline 4.10 (3.5, 3.6.8)
 * and e-Invoice Guideline 4.8 (2.3.6): ask the seller before the month of the
 * purchase ends, check what comes back, and ask for it to be rejected in the
 * MyInvois portal within 72 hours of its validation if it is wrong.
 */
export const EINVOICE_STEPS: { value: EInvoiceStep; label: string }[] = [
  { value: "wanted", label: "Belum diminta" },
  { value: "asked", label: "Sudah diminta" },
  { value: "received", label: "Sudah diterima" },
]

/** How many days before the last one the bell speaks of it. */
export const ASK_REMINDER = 7

export const stepOf = ({ details }: Pick<Task, "details">) =>
  details?.eInvoiceStep ?? null

/** Later the seller may refuse: the receipt is then in LHDN's monthly one. */
export const lastDayToAsk = (paidOn: string) =>
  addDays(`${monthAfter(paidOn.slice(0, 7))}-01`, -1)

/** 72 hours after `at`, both `YYYY-MM-DDTHH:MM` in Malaysia. */
export const rejectUntil = (at: string) =>
  `${addDays(at.slice(0, 10), 3)}${at.slice(10)}`
