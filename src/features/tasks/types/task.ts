export type Task = {
  id: string
  title: string
  personId: string
  personName: string
  /** `YYYY-MM-DD` in Malaysia. */
  dueOn: string | null
  assigneeId: string | null
  assigneeName: string | null
  createdBy: string | null
  completedAt: Date | null
  completedByName: string | null
}

export type TaskStatus = "done" | "late" | "unassigned" | "assigned"
export type ListedTask = Task & { status: TaskStatus }

/** What the form fills in. */
export type TaskInput = {
  title: string
  personId: string
  dueOn: string | null
  assigneeId: string | null
}
