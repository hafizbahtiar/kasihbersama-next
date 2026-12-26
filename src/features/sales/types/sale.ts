/** What a business sold: a total of a day or longer, or one customer's order. */
export type Sale = {
  id: string
  businessId: string
  soldOn: string
  amountSen: number
  note: string | null
  customerId: string | null
  customerName: string | null
}
export type NewSale = Omit<Sale, "customerName">

/** `customerId` is empty for nobody in particular. */
export type SaleInput = {
  amount: string
  soldOn: string
  note: string
  customerId: string
}
export type SaleFields = Pick<
  Sale,
  "soldOn" | "amountSen" | "note" | "customerId"
>
