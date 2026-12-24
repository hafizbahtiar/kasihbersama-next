import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Task, TaskInput } from "../types/task.ts"

export type TaskChange = Partial<TaskInput> &
  Partial<{ completedAt: Date | null; completedBy: string | null }>

/**
 * Changes answer false, and do nothing, as in `CircleRepository`. Also when
 * someone else took or finished the task after `task` was read.
 */
export interface TaskRepository {
  /** Every open task, and those finished since `since`. */
  list(circleId: string, since: Date): Promise<Task[]>
  add(actor: MemberRef, task: TaskInput, subject: string): Promise<boolean>
  update(
    actor: MemberRef,
    task: Task,
    change: TaskChange,
    action: CircleAction,
    subject: string
  ): Promise<boolean>
  remove(actor: MemberRef, task: Task): Promise<boolean>
}
