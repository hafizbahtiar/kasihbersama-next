import type { Circle, CircleMember } from "../../circles/types/circle.ts"
import type { Person } from "../../persons/types/person.ts"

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
  assigneeId: string | null
  assigneeName: string | null
  createdBy: string | null
  completedAt: Date | null
  completedByName: string | null
}

export type TaskStatus = "done" | "late" | "unassigned" | "assigned"
export type ListedTask = Task & { status: TaskStatus }

/** What the form fills in. */
export type TaskInput = Pick<
  Task,
  | "title"
  | "personId"
  | "dueOn"
  | "dueAt"
  | "repeat"
  | "weekdays"
  | "assigneeId"
>

/** What a form showed, so saving it cannot undo what someone did meanwhile. */
export type SeenTask = Pick<Task, "assigneeId" | "dueOn">

/** A circle a task can be in, with who it can be for and who can do it. */
export type TaskPlace = {
  circle: Circle
  persons: Person[]
  members: CircleMember[]
}
