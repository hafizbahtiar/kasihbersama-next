import type { StreetAddress } from "../../system/types/system.ts"

/** Someone who buys from one of the reader's own businesses. Only they see it. */
export type Customer = {
  id: string
  name: string
  phone: string | null
  note: string | null
} & { [part in keyof StreetAddress]: string | null }
export type CustomerFields = Omit<Customer, "id">
export type CustomerInput = Record<keyof CustomerFields, string>

/** With what the sales marked for them add up to. */
export type ListedCustomer = Customer & {
  purchases: number
  spentSen: number
  lastSoldOn: string | null
}

export type Purchase = {
  id: string
  soldOn: string
  amountSen: number
  note: string | null
}

export const MAX_CUSTOMERS = 500
/** How many of a customer's purchases are listed, the newest first. */
export const SHOWN_PURCHASES = 20
