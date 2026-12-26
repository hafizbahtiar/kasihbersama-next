import { AppError } from "../../../shared/lib/app-error.ts"
import { addDays } from "../../../shared/lib/days.ts"
import type { ListedTask, SeenPayment, Task } from "../types/task.ts"
import type { Category } from "./categories.ts"
import type { parseReceipt } from "./input.ts"

const MONTH = new Intl.DateTimeFormat("ms-MY", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

export const isMonth = (value: unknown): value is string =>
  typeof value === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(value)

/** The `YYYY-MM` to show: as asked, but nothing is paid in the future. */
export function monthToShow(value: unknown, today: string) {
  const current = today.slice(0, 7)
  return isMonth(value) && value < current ? value : current
}

/** "Disember 2026" */
export const monthTitle = (month: string) =>
  MONTH.format(new Date(`${month}-01`))

export const monthBefore = (month: string) =>
  addDays(`${month}-01`, -1).slice(0, 7)
export const monthAfter = (month: string) =>
  addDays(`${month}-01`, 31).slice(0, 7)

export const totalSen = (tasks: Pick<Task, "amountSen">[]) =>
  tasks.reduce((sum, { amountSen }) => sum + (amountSen ?? 0), 0)

/** Bills still to pay by the end of this month, late ones too. */
export const unpaidBy = (tasks: ListedTask[], month: string) =>
  tasks.filter(
    ({ isBill, status, dueOn }) =>
      isBill && status !== "done" && dueOn && dueOn.slice(0, 7) <= month
  )

/** Whether this is the payment a form showed, still as it was. */
export const isSeenPayment = (
  task: Task,
  taskId: unknown,
  seen: Partial<SeenPayment>
) =>
  task.id === taskId &&
  (["title", "category", "amountSen", "paidOn", "photoId"] as const).every(
    (name) => task[name] === seen[name]
  ) &&
  (task.businessId ?? null) === (seen.businessId ?? null) &&
  JSON.stringify([task.items, task.details]) ===
    JSON.stringify([seen.items ?? null, seen.details ?? null])

/** What was spent on each type, the most first. */
export function totalsByCategory(
  payments: Pick<Task, "category" | "amountSen">[]
) {
  const totals = new Map<Category, number>()
  for (const { category, amountSen } of payments) {
    if (category) {
      totals.set(category, (totals.get(category) ?? 0) + (amountSen ?? 0))
    }
  }
  return [...totals].sort(([, a], [, b]) => b - a)
}

/** What was spent on one business, or on oneself without one. */
export const spentOn = <T extends Pick<Task, "businessId">>(
  tasks: T[],
  businessId?: string
) => tasks.filter((task) => (task.businessId ?? undefined) === businessId)

/** A receipt is a bill that was paid the moment it is added. */
export const asPaidTask = (receipt: ReturnType<typeof parseReceipt>) => ({
  ...receipt,
  isBill: true,
  isReceipt: true,
  completedAt: new Date(),
  dueOn: receipt.paidOn,
  dueAt: null,
  repeat: null,
  weekdays: null,
  repeatFrom: null,
})

/** Opening a bill again would lose the picture without a word. */
export const hasPhoto = () =>
  new AppError(
    "task.photo.kept",
    "Bil ini ada gambar resit. Buang gambar itu di Belanja dahulu, kemudian buka semula."
  )
