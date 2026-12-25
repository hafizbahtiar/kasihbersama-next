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
export type ReceiptInput = PaymentInput & { title: string; category: string }
/** A payment as a form showed it. */
export type SeenPayment = Pick<
  Task,
  "title" | "category" | "amountSen" | "paidOn" | "photoId"
>

/** A circle a task can be in, with who it can be for and who can do it. */
export type TaskPlace = {
  circle: Circle
  persons: Person[]
  members: CircleMember[]
}
