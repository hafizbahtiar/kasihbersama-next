import type { Task, TaskStatus } from "../types/task.ts"

/** Malaysia is UTC+8 all year. */
export const dayInMalaysia = (now: Date) =>
  new Date(now.getTime() + 8 * 60 * 60_000).toISOString().slice(0, 10)

export function statusOf(
  { completedAt, dueOn, assigneeId }: Task,
  now: Date
): TaskStatus {
  if (completedAt) {
    return "done"
  }
  // Not late until the day itself is over.
  if (dueOn && dueOn < dayInMalaysia(now)) {
    return "late"
  }
  return assigneeId ? "assigned" : "unassigned"
}
