import { AppError } from "../../../shared/lib/app-error.ts"
import { formatTime } from "../../../shared/lib/days.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManagePersons } from "../../circles/lib/permissions.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  changed,
  forbidden,
  mustApply,
  pickHelper,
  pickPerson,
  requireHelper,
} from "../../circles/services/access.ts"
import type { PersonRepository } from "../../persons/repositories/person-repository.ts"
import { parseTitle, parseWhen } from "../lib/input.ts"
import { describeRepeat, nextDueOn } from "../lib/repeat.ts"
import { statusOf } from "../lib/status.ts"
import type { TaskRepository } from "../repositories/task-repository.ts"
import type { ListedTask, SeenTask, Task } from "../types/task.ts"

const DAY = 24 * 60 * 60_000
/** Finished tasks stay on the list this long. */
const FINISHED_MS = 30 * DAY
const DETAILS = ["title", "personId", "dueAt", "repeat", "weekdays"] as const
const EVERYONE = "seluruh keluarga"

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

  /** `newId`: see `asNewId`. */
  async add(
    user: AuthUser,
    circleId: unknown,
    rawInput: unknown,
    newId?: unknown
  ) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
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
      describeRepeat(input),
      `untuk ${person?.fullName ?? EVERYONE}`,
      assignee && `dibuat oleh ${assignee.displayName}`,
    ]
      .filter(Boolean)
      .join(", ")
    mustApply(
      await this.deps.repository.add(actor, input, subject, asNewId(newId))
    )
  }

  /**
   * `seen` is the task as the form showed it, so saving does not quietly take
   * it from someone who took it meanwhile, bring back a date already done, or
   * undo what someone else just changed.
   */
  async edit(
    user: AuthUser,
    circleId: unknown,
    taskId: unknown,
    rawInput: unknown,
    rawSeen: unknown
  ) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const task = await this.findOpen(actor.circleId, taskId)
    const seen = (rawSeen ?? {}) as Partial<SeenTask>
    if (
      task.assigneeId !== seen.assigneeId ||
      task.dueOn !== seen.dueOn ||
      DETAILS.some((name) => name in seen && task[name] !== seen[name])
    ) {
      throw changed()
    }
    const { input, person, assignee } = await this.parse(
      actor.circleId,
      rawInput,
      task
    )
    const details = [
      input.title !== task.title && `kepada ${input.title}`,
      input.personId !== task.personId &&
        `untuk ${person?.fullName ?? EVERYONE}`,
      input.dueOn !== task.dueOn &&
        (input.dueOn ? `tarikh ${input.dueOn}` : "tanpa tarikh"),
      input.dueAt !== task.dueAt &&
        (input.dueAt ? `pukul ${formatTime(input.dueAt)}` : "tanpa masa"),
      describeRepeat(input) !== describeRepeat(task) &&
        (describeRepeat(input) ?? "tidak berulang"),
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
    const actor = await requireHelper(this.deps.circles, user, circleId)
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

  /**
   * Anyone who does tasks may, not only whoever has it: families help out.
   * `seenDueOn` keeps a second press from finishing the next date as well.
   * Answers with that next date, or null when it does not repeat.
   */
  async complete(
    user: AuthUser,
    circleId: unknown,
    taskId: unknown,
    seenDueOn: unknown
  ) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const task = await this.findOpen(actor.circleId, taskId)
    if (task.dueOn !== seenDueOn) {
      throw changed()
    }
    const next = nextDueOn(task, inMalaysia(new Date()).day)
    if (next) {
      mustApply(
        await this.deps.repository.completeOnce(
          actor,
          task,
          next,
          `${task.title}, ${task.dueOn}`
        )
      )
      return next
    }
    mustApply(
      await this.deps.repository.update(
        actor,
        task,
        { completedAt: new Date(), completedBy: actor.userId },
        "task_completed",
        task.title
      )
    )
    return null
  }

  async reopen(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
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
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const task = await this.find(actor.circleId, taskId)
    if (task.createdBy !== user.id && !canManagePersons(actor.role)) {
      throw forbidden()
    }
    mustApply(await this.deps.repository.remove(actor, task))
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

  private async parse(circleId: string, raw: unknown, before?: Task) {
    const fields = (raw ?? {}) as Record<string, unknown>
    const title = parseTitle(fields.title)
    const when = parseWhen(fields, before)
    const [persons, members] = await Promise.all([
      this.deps.persons.list(circleId),
      this.deps.circles.listMembers(circleId),
    ])
    const person =
      fields.personId === null ? null : pickPerson(persons, fields.personId)
    const assignee = pickHelper(members, fields.assigneeId)
    const input = {
      title,
      ...when,
      personId: person?.id ?? null,
      assigneeId: assignee?.userId ?? null,
    }
    return { input, person, assignee }
  }
}
