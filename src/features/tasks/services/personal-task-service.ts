import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { parseTitle, parseWhen } from "../lib/input.ts"
import { nextDueOn } from "../lib/repeat.ts"
import { statusOf } from "../lib/status.ts"
import type { PersonalTaskRepository } from "../repositories/personal-task-repository.ts"
import type { ListedTask, Task } from "../types/task.ts"

const DAY = 24 * 60 * 60_000
/** Finished ones stay on the list this long, and are then deleted. */
const FINISHED_MS = 30 * DAY

type Dependencies = {
  repository: PersonalTaskRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** Tasks only their owner sees: no circle, and no history. */
export class PersonalTaskService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async list(user: AuthUser): Promise<ListedTask[]> {
    const now = new Date()
    return (await this.read(user)).map((task) => ({
      ...task,
      status: statusOf(task, now),
    }))
  }

  /** `newId`: see `asNewId`. */
  async add(user: AuthUser, rawInput: unknown, newId?: unknown) {
    const fields = parse(rawInput)
    if (!(await this.deps.limiter.allow(`task:add:${user.id}`, 200, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    await this.deps.repository.add(user.id, fields, asNewId(newId))
  }

  /** `seenDueOn`: see `complete`. */
  async edit(
    user: AuthUser,
    taskId: unknown,
    rawInput: unknown,
    seenDueOn: unknown
  ) {
    const task = await this.findOpen(user, taskId, seenDueOn)
    mustApply(
      await this.deps.repository.update(user.id, task, parse(rawInput, task))
    )
  }

  /**
   * Answers with the next date, or null when it does not repeat. `seenDueOn`
   * keeps a second press, or another tab, from finishing that one as well.
   */
  async complete(user: AuthUser, taskId: unknown, seenDueOn: unknown) {
    const { repository } = this.deps
    const now = new Date()
    const task = await this.findOpen(user, taskId, seenDueOn)
    const next = nextDueOn(task, inMalaysia(now).day)
    mustApply(
      next
        ? await repository.completeOnce(user.id, task, next)
        : await repository.update(user.id, task, { completedAt: now })
    )
    await repository.removeFinished(
      user.id,
      new Date(now.getTime() - FINISHED_MS)
    )
    return next
  }

  async reopen(user: AuthUser, taskId: unknown) {
    const task = await this.find(user, taskId)
    if (!task.completedAt) {
      throw changed()
    }
    mustApply(
      await this.deps.repository.update(user.id, task, { completedAt: null })
    )
  }

  async remove(user: AuthUser, taskId: unknown) {
    const task = await this.find(user, taskId)
    mustApply(await this.deps.repository.remove(user.id, task.id))
  }

  private read(user: AuthUser) {
    return this.deps.repository.list(
      user.id,
      new Date(Date.now() - FINISHED_MS)
    )
  }

  private async find(user: AuthUser, taskId: unknown) {
    const task = (await this.read(user)).find(({ id }) => id === taskId)
    if (!task) {
      throw changed()
    }
    return task
  }

  private async findOpen(user: AuthUser, taskId: unknown, seenDueOn: unknown) {
    const task = await this.find(user, taskId)
    if (task.completedAt || task.dueOn !== seenDueOn) {
      throw changed()
    }
    return task
  }
}

function parse(raw: unknown, before?: Task) {
  const fields = (raw ?? {}) as Record<string, unknown>
  return { title: parseTitle(fields.title), ...parseWhen(fields, before) }
}

const changed = () =>
  new AppError(
    "task.changed",
    "Tugasan ini baru sahaja berubah. Muat semula halaman dan cuba lagi."
  )

function mustApply(isApplied: boolean) {
  if (!isApplied) {
    throw changed()
  }
}
