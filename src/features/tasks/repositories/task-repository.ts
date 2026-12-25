import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Payment, SeenTask, Task } from "../types/task.ts"

export type TaskFields = SeenTask & Pick<Task, "repeatFrom">
export type TaskChange = Partial<TaskFields> &
  Partial<{
    completedAt: Date | null
    completedBy: string | null
    paidOn: string | null
    photoId: string | null
    isReceipt: boolean
    items: Task["items"]
    details: Task["details"]
  }>

/**
 * Changes answer false, and do nothing, as in `CircleRepository`. Also when
 * someone else took, moved or finished the task after `task` was read.
 */
export interface TaskRepository {
  /** Every open task, and those finished since `since`. No receipts. */
  list(circleId: string, since: Date): Promise<Task[]>
  /** Bills paid and receipts of this month, `YYYY-MM`. The latest first. */
  listPayments(circleId: string, month: string): Promise<Task[]>
  /**
   * True, without a second one, when `id` is there already. A receipt is added
   * already paid.
   */
  add(
    actor: MemberRef,
    task: TaskFields & TaskChange,
    subject: string,
    id?: string
  ): Promise<boolean>
  update(
    actor: MemberRef,
    task: Task,
    change: TaskChange,
    action: CircleAction,
    subject: string
  ): Promise<boolean>
  /** For one that repeats: leaves a done copy, and moves on to `nextDueOn`. */
  completeOnce(
    actor: MemberRef,
    task: Task,
    nextDueOn: string,
    subject: string,
    payment: Payment | null
  ): Promise<boolean>
  remove(actor: MemberRef, task: Task): Promise<boolean>
}
