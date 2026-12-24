import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canDoTasks, canManagePersons } from "../../circles/lib/permissions.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  changed,
  forbidden,
  mustApply,
  requireMember,
} from "../../circles/services/access.ts"
import type { PersonRepository } from "../../persons/repositories/person-repository.ts"
import { statusOf } from "../lib/status.ts"
import type { TaskRepository } from "../repositories/task-repository.ts"
import type { ListedTask, Task } from "../types/task.ts"

const DAY = 24 * 60 * 60_000
/** Finished tasks stay on the list this long. */
const FINISHED_MS = 30 * DAY

type Dependencies = {
  repository: TaskRepository
  circles: Pick<CircleRepository, "findForUser" | "listMembers">
  persons: Pick<PersonRepository, "list">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** The rules for tasks. Only `user` can be trusted. */
export class TaskService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** Everyone in the circle sees them. Empty for outsiders. */
  async list(user: AuthUser, circleId: unknown): Promise<ListedTask[]> {
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    if (!circle) {
      return []
    }
    const now = new Date()
    return (await this.read(circle.id)).map((task) => ({
      ...task,
      status: statusOf(task, now),
    }))
  }

  async add(user: AuthUser, circleId: unknown, rawInput: unknown) {
    const actor = await this.asHelper(user, circleId)
    const { input, person, assignee } = await this.parse(
      actor.circleId,
      rawInput
    )
    if (!(await this.deps.limiter.allow(`task:add:${user.id}`, 200, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    const subject = [
      input.title,
      `untuk ${person.fullName}`,
      assignee && `dibuat oleh ${assignee.displayName}`,
    ]
      .filter(Boolean)
      .join(", ")
    mustApply(await this.deps.repository.add(actor, input, subject))
  }

  /**
   * `seenAssigneeId` is who had the task when the form was opened, so saving
   * does not quietly take it from someone who took it meanwhile.
   */
  async edit(
    user: AuthUser,
    circleId: unknown,
    taskId: unknown,
    rawInput: unknown,
    seenAssigneeId: unknown
  ) {
    const actor = await this.asHelper(user, circleId)
    const task = await this.findOpen(actor.circleId, taskId)
    if (task.assigneeId !== seenAssigneeId) {
      throw changed()
    }
    const { input, person, assignee } = await this.parse(
      actor.circleId,
      rawInput
    )
    const details = [
      input.title !== task.title && `kepada ${input.title}`,
      input.personId !== task.personId && `untuk ${person.fullName}`,
      input.dueOn !== task.dueOn &&
        (input.dueOn ? `tarikh ${input.dueOn}` : "tanpa tarikh"),
      input.assigneeId !== task.assigneeId &&
        (assignee ? `dibuat oleh ${assignee.displayName}` : "belum ada orang"),
    ].filter(Boolean)
    if (details.length) {
      mustApply(
        await this.deps.repository.update(
          actor,
          task,
          input,
          "task_updated",
          [task.title, ...details].join(", ")
        )
      )
    }
  }

  /** "Saya buat". Only a task nobody has: of two people, one gets it. */
  async take(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await this.asHelper(user, circleId)
    const task = await this.findOpen(actor.circleId, taskId)
    if (task.assigneeId) {
      throw new AppError("task.taken", "Tugasan ini sudah diambil orang lain.")
    }
    mustApply(
      await this.deps.repository.update(
        actor,
        task,
        { assigneeId: actor.userId },
        "task_taken",
        task.title
      )
    )
  }

  /** Anyone who does tasks may, not only whoever has it: families help out. */
  async complete(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await this.asHelper(user, circleId)
    const task = await this.findOpen(actor.circleId, taskId)
    mustApply(
      await this.deps.repository.update(
        actor,
        task,
        { completedAt: new Date(), completedBy: actor.userId },
        "task_completed",
        task.title
      )
    )
  }

  async reopen(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await this.asHelper(user, circleId)
    const task = await this.find(actor.circleId, taskId)
    if (!task.completedAt) {
      throw changed()
    }
    mustApply(
      await this.deps.repository.update(
        actor,
        task,
        { completedAt: null, completedBy: null },
        "task_reopened",
        task.title
      )
    )
  }

  /** Whoever added it, or the owner and admins. */
  async remove(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await this.asHelper(user, circleId)
    const task = await this.find(actor.circleId, taskId)
    if (task.createdBy !== user.id && !canManagePersons(actor.role)) {
      throw forbidden()
    }
    mustApply(await this.deps.repository.remove(actor, task))
  }

  private async asHelper(user: AuthUser, circleId: unknown) {
    const { actor } = await requireMember(this.deps.circles, user, circleId)
    if (!canDoTasks(actor.role)) {
      throw forbidden()
    }
    return actor
  }

  private read(circleId: string) {
    return this.deps.repository.list(
      circleId,
      new Date(Date.now() - FINISHED_MS)
    )
  }

  private async find(circleId: string, taskId: unknown): Promise<Task> {
    const task = (await this.read(circleId)).find(({ id }) => id === taskId)
    if (!task) {
      throw changed()
    }
    return task
  }

  private async findOpen(circleId: string, taskId: unknown) {
    const task = await this.find(circleId, taskId)
    if (task.completedAt) {
      throw changed()
    }
    return task
  }

  private async parse(circleId: string, raw: unknown) {
    const fields = (raw ?? {}) as Record<string, unknown>
    const title = parseTitle(fields.title)
    const dueOn = parseDay(fields.dueOn)
    const [persons, members] = await Promise.all([
      this.deps.persons.list(circleId),
      this.deps.circles.listMembers(circleId),
    ])
    const person = persons.find(({ id }) => id === fields.personId)
    const assignee = members.find(
      ({ userId, role }) => userId === fields.assigneeId && canDoTasks(role)
    )
    if (!person || (!assignee && fields.assigneeId !== null)) {
      throw changed()
    }
    const input = {
      title,
      dueOn,
      personId: person.id,
      assigneeId: assignee?.userId ?? null,
    }
    return { input, person, assignee }
  }
}

function parseTitle(value: unknown) {
  // Invisible and direction-changing characters go; emoji and symbols stay.
  const title = asId(value)
    .replace(/[\s\p{C}]+/gu, " ")
    .trim()
  if (!title || title.length > 200) {
    throw new AppError(
      "task.title.invalid",
      "Isi tajuk tugasan, tidak lebih 200 aksara."
    )
  }
  return title
}

function parseDay(value: unknown) {
  if (value === null) {
    return null
  }
  const day = asId(value)
  const date = new Date(`${day}T00:00:00Z`)
  if (
    !/^20\d\d-\d\d-\d\d$/.test(day) ||
    Number.isNaN(date.getTime()) ||
    // 31 February would roll over to March.
    date.toISOString().slice(0, 10) !== day
  ) {
    throw new AppError("task.date.invalid", "Pilih tarikh yang betul.")
  }
  return day
}
