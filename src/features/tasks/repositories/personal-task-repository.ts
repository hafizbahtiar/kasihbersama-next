import type { Payment, Task } from "../types/task.ts"
import type { WhenFields } from "../lib/input.ts"

export type PersonalTaskFields = WhenFields &
  Pick<Task, "title" | "isBill" | "amountSen" | "category" | "businessId">
export type PersonalTaskChange = Partial<PersonalTaskFields> &
  Partial<
    Pick<
      Task,
      "completedAt" | "paidOn" | "photoId" | "isReceipt" | "items" | "details"
    >
  >

/**
 * Tasks only their owner sees. A change answers false when it is not theirs, or
 * was finished or moved after `task` was read.
 */
export interface PersonalTaskRepository {
  /** Whether they have a business with this id. */
  hasBusiness(ownerId: string, businessId: string): Promise<boolean>
  /** Every open task, and those finished since `since`. No receipts. */
  list(ownerId: string, since: Date): Promise<Task[]>
  /** As in `TaskRepository`. */
  listPayments(ownerId: string, month: string): Promise<Task[]>
  /** The years something was paid for each business, the newest first. */
  listBusinessYears(
    ownerId: string
  ): Promise<{ businessId: string | null; year: string }[]>
  add(
    ownerId: string,
    fields: PersonalTaskFields & PersonalTaskChange,
    id: string
  ): Promise<void>
  update(
    ownerId: string,
    task: Task,
    change: PersonalTaskChange
  ): Promise<boolean>
  /** As in `TaskRepository`. */
  completeOnce(
    ownerId: string,
    task: Task,
    nextDueOn: string,
    payment: Payment | null
  ): Promise<boolean>
  remove(ownerId: string, id: string): Promise<boolean>
  /** Not the bills: those are the payment history. */
  removeFinished(ownerId: string, before: Date): Promise<void>
}
