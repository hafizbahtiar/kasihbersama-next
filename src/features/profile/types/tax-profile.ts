import type { IconName } from "../../../shared/lib/icon-names.ts"

/** LHDN's kinds of number that say who a buyer is. A company has a BRN. */
export const TAX_ID_TYPES = ["NRIC", "PASSPORT", "ARMY", "BRN"] as const
export type TaxIdType = (typeof TAX_ID_TYPES)[number]

/** What a seller asks for to issue an e-invoice. Empty for nothing. */
export type TaxProfileInput = {
  idType: TaxIdType
  /** As on the identity card, or as registered with SSM. */
  name: string
  idNumber: string
  tin: string
  sstNo: string
  email: string
  phone: string
  /** One of their own addresses. */
  addressId: string
}
export type TaxProfile = TaxProfileInput & {
  id: string
  /** The whole address, as it is now. */
  address: string
  /** When LHDN said its two numbers belong together. */
  checkedAt: Date | null
}

/** For the table: enough to know which one, not enough to use it. */
export type TaxProfileSummary = Pick<
  TaxProfile,
  "id" | "idType" | "name" | "address" | "checkedAt"
> & {
  /** Only their first and last characters. */
  tin: string
  idNumber: string
  /** Whether LHDN can be asked about it. */
  hasBoth: boolean
  icon: IconName | null
  /** False when its numbers were sealed with a key that is lost. */
  isReadable: boolean
}

/** Oneself and a few businesses. */
export const MAX_TAX_PROFILES = 5
