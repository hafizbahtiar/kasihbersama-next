import type { Circle, CircleMember } from "../../circles/types/circle.ts"
import type { Person } from "../../persons/types/person.ts"
import type { Category } from "../lib/categories.ts"

export type Repeat = "weekly" | "monthly" | "yearly"

export type Task = {
  id: string
  title: string
  /** Null for the whole family. */
  personId: string | null
  personName: string | null
  /** `YYYY-MM-DD` in Malaysia. */
  dueOn: string | null
  /** `HH:MM` in Malaysia. */
  dueAt: string | null
  /** Null for once. */
  repeat: Repeat | null
  /** Only for weekly: "135" is Monday, Wednesday and Friday. */
  weekdays: string | null
  /** The date it was set to, which decides the later ones. */
  repeatFrom: string | null
  /** Something to pay. */
  isBill: boolean
  /** A guess until it is paid, then what was paid. */
  amountSen: number | null
  /** The day it was paid, as `YYYY-MM-DD`. */
  paidOn: string | null
  /** What a bill is for. */
  category: Category | null
  /** Money spent without a bill first. Only among the payments. */
  isReceipt: boolean
  /** The picture of the receipt, at `/receipts/<id>`. */
  photoId: string | null
  /** What was bought, if they listed it. Only for a receipt. */
  items: ReceiptItem[] | null
  /** Who sold it, its number, tax and so on. Only for a receipt. */
  details: ReceiptDetails | null
  /** The owner's business it was spent on. Only on one's own. */
  businessId?: string | null
  assigneeId: string | null
  assigneeName: string | null
  createdBy: string | null
  completedAt: Date | null
  completedByName: string | null
}

export type TaskStatus = "done" | "late" | "unassigned" | "assigned"
export type ListedTask = Task & { status: TaskStatus }

/** What a form showed, so saving it cannot undo what someone did meanwhile. */
export type SeenTask = Pick<
  Task,
  | "title"
  | "personId"
  | "dueOn"
  | "dueAt"
  | "repeat"
  | "weekdays"
  | "assigneeId"
  | "isBill"
  | "amountSen"
  | "category"
  | "businessId"
>

/** What the form fills in. The amount as typed, in ringgit. */
export type TaskInput = Omit<SeenTask, "amountSen"> & { amount: string }

/** What was paid, as typed. */
export type PaymentInput = {
  amount: string
  paidOn: string
  /** Undefined leaves the one there is, null takes it away. */
  photo?: Blob | null
}
export type Payment = {
  amountSen: number
  paidOn: string
  photoId: string | null
}

/** A receipt, or changes to a payment. A bill keeps its own title. */
export type ReceiptInput = PaymentInput & {
  title: string
  category: string
  /** Null for oneself. Only on one's own. */
  businessId?: string | null
  items?: ReceiptItemInput[]
  details?: ReceiptDetailsInput
}

export type ReceiptItem = {
  name: string
  quantity: number
  /** The price of one. */
  priceSen: number | null
  /** LHDN's classification, as in `ITEM_CODES`. */
  code?: string
}
/** As typed. */
export type ReceiptItemInput = {
  name: string
  quantity: string
  price: string
  code?: string
}

/** Named after the fields of LHDN's e-invoice. Null where it was not printed. */
export type ReceiptDetails = {
  /** The company, where the title is the shop. */
  sellerName: string | null
  sellerTin: string | null
  /** SSM's number, or the identity number of a seller without a company. */
  sellerRegNo: string | null
  sellerSstNo: string | null
  /** The number of the receipt itself. */
  number: string | null
  /** `HH:MM` */
  time: string | null
  /** As in `PAYMENT_MODES`. */
  paidWith: string | null
  discountSen: number | null
  serviceChargeSen: number | null
  /** Each one printed. Null when there is none. */
  taxes: ReceiptTax[] | null
  /** Below zero when it was rounded down. */
  roundingSen: number | null
  /** The two parts of LHDN's link to a validated e-invoice. */
  eInvoice: { id: string; key: string } | null
  /** Where asking for one is. Missing from receipts kept before this was. */
  eInvoiceStep?: EInvoiceStep | null
  /** When LHDN validated it, `YYYY-MM-DDTHH:MM` in Malaysia. */
  eInvoiceAt?: string | null
}
export type EInvoiceStep = "wanted" | "asked" | "received"
export type ReceiptTax = {
  /** As in `TAX_TYPES`. */
  type: string | null
  /** In percent. */
  rate: number | null
  amountSen: number | null
}
export type ReceiptTaxInput = { type: string; rate: string; amount: string }

/** As typed. Empty where there is none. */
export type ReceiptDetailsInput = Record<
  | "sellerName"
  | "sellerTin"
  | "sellerRegNo"
  | "sellerSstNo"
  | "number"
  | "time"
  | "paidWith"
  | "discount"
  | "serviceCharge"
  | "rounding"
  | "eInvoiceLink"
  | "eInvoiceStep"
  | "eInvoiceDay"
  | "eInvoiceTime",
  string
> & { taxes: ReceiptTaxInput[] }

/** What was read from a picture. Empty when it could not be. */
export type ReceiptDraft = Required<
  Omit<ReceiptInput, "photo" | "businessId">
> & {
  /** What to look at again, in words. */
  warning: string
}

/** A payment as a form showed it. */
export type SeenPayment = Pick<
  Task,
  | "title"
  | "category"
  | "businessId"
  | "amountSen"
  | "paidOn"
  | "photoId"
  | "items"
  | "details"
>

/** One of the reader's own, from their tax details. */
export type Business = { id: string; name: string }

/** A circle a task can be in, with who it can be for and who can do it. */
export type TaskPlace = {
  circle: Circle
  persons: Person[]
  members: CircleMember[]
}
