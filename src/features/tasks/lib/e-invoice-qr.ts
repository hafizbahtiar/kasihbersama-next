import { isEInvoiceLink } from "./receipt-details.ts"

/**
 * What a QR code on a receipt is for. LHDN's is printed on an e-invoice that was
 * issued; a shop's own opens its page, often the form to ask for one. Undefined
 * for any other, such as one to pay with.
 */
export function understandQr(text: string) {
  const link = text.trim()
  if (isEInvoiceLink(link)) {
    return { kind: "lhdn" as const, link }
  }
  const url = URL.canParse(link) ? new URL(link) : undefined
  // Personal details are typed there, so never one without encryption, nor one
  // that hides its address behind a name (https://shop@other.example).
  return url?.protocol === "https:" && !url.username && !url.password
    ? { kind: "shop" as const, url: url.href, host: url.host }
    : undefined
}
