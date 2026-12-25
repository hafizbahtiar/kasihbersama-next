import type { Task } from "../types/task.ts"
import type { WhenFields } from "../lib/input.ts"

export type PersonalTaskFields = WhenFields & Pick<Task, "title">
export type PersonalTaskChange = Partial<PersonalTaskFields> &
  Partial<Pick<Task, "completedAt">>

/**
 * Tasks only their owner sees. A change answers false when it is not theirs, or
 * was finished or moved after `task` was read.
 */
export interface PersonalTaskRepository {
  /** Every open task, and those finished since `since`. */
  list(ownerId: string, since: Date): Promise<Task[]>
  add(ownerId: string, fields: PersonalTaskFields, id: string): Promise<void>
  update(
    ownerId: string,
    task: Task,
    change: PersonalTaskChange
  ): Promise<boolean>
  /** As in `TaskRepository`. */
  completeOnce(ownerId: string, task: Task, nextDueOn: string): Promise<boolean>
  remove(ownerId: string, id: string): Promise<boolean>
  removeFinished(ownerId: string, before: Date): Promise<void>
}
