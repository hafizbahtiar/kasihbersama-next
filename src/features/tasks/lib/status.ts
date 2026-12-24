import { inMalaysia } from "../../../shared/lib/format-date.ts"
import type { Task, TaskStatus } from "../types/task.ts"

export function statusOf(
  { completedAt, dueOn, assigneeId }: Task,
  now: Date
): TaskStatus {
  if (completedAt) {
    return "done"
  }
  // Not late until the day itself is over.
  if (dueOn && dueOn < inMalaysia(now).day) {
    return "late"
  }
  return assigneeId ? "assigned" : "unassigned"
}

/** Late, for today, or nobody has it. */
export function needsAttention(task: Task, now: Date) {
  const status = statusOf(task, now)
  return (
    status === "late" ||
    status === "unassigned" ||
    (status === "assigned" && task.dueOn === inMalaysia(now).day)
  )
}
