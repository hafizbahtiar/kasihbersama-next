import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Task, TaskInput } from "../types/task.ts"

export type TaskFields = TaskInput & Pick<Task, "repeatFrom">
export type TaskChange = Partial<TaskFields> &
  Partial<{ completedAt: Date | null; completedBy: string | null }>

/**
 * Changes answer false, and do nothing, as in `CircleRepository`. Also when
 * someone else took, moved or finished the task after `task` was read.
 */
export interface TaskRepository {
  /** Every open task, and those finished since `since`. */
  list(circleId: string, since: Date): Promise<Task[]>
  /** True, without a second one, when `id` is there already. */
  add(
    actor: MemberRef,
    task: TaskFields,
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
    subject: string
  ): Promise<boolean>
  remove(actor: MemberRef, task: Task): Promise<boolean>
}
