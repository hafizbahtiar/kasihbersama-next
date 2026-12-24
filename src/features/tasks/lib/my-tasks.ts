import { canDoTasks } from "../../circles/lib/permissions.ts"
import type { Circle } from "../../circles/types/circle.ts"
import type { ListedTask } from "../types/task.ts"

/** `circle` is undefined for one only its owner sees. */
export type MyTask = ListedTask & { circle?: Circle }

/**
 * What a person has to do, and what they could take, from all their circles.
 * What is done stays on its circle's page; only their own has no other place.
 */
export function sortMyTasks(
  userId: string,
  sources: { circle: Circle; tasks: ListedTask[] }[],
  own: ListedTask[]
): { mine: MyTask[]; free: MyTask[] } {
  const open: MyTask[] = sources.flatMap(({ circle, tasks }) =>
    tasks
      .filter(({ status }) => status !== "done")
      .map((task) => ({ ...task, circle }))
  )
  return {
    mine: [...open.filter((task) => task.assigneeId === userId), ...own].sort(
      byDate
    ),
    free: open
      .filter(
        ({ assigneeId, circle }) =>
          !assigneeId && circle && canDoTasks(circle.role)
      )
      .sort(byDate),
  }
}

// Open first, the soonest on top and those without a date after. Done ones are
// equal, and keep the order they came in.
const key = ({ status, dueOn, dueAt }: MyTask) =>
  status === "done" ? "2" : `${dueOn ? 0 : 1} ${dueOn ?? ""} ${dueAt ?? ""}`
const byDate = (a: MyTask, b: MyTask) =>
  key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0
