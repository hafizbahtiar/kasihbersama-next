import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import {
  parseBill,
  parsePayment,
  parseReceipt,
  parseTitle,
  parseWhen,
} from "../lib/input.ts"
import {
  asPaidTask,
  hasPhoto,
  isMonth,
  isSeenPayment,
} from "../lib/payments.ts"
import { nextDueOn } from "../lib/repeat.ts"
import { statusOf } from "../lib/status.ts"
import type { PersonalTaskRepository } from "../repositories/personal-task-repository.ts"
import type {
  ListedTask,
  PaymentInput,
  SeenPayment,
  Task,
} from "../types/task.ts"
import type { ReceiptPhotos } from "./receipt-photos.ts"

const DAY = 24 * 60 * 60_000
/** Finished ones stay on the list this long. Then all but bills are deleted. */
const FINISHED_MS = 30 * DAY

type Dependencies = {
  repository: PersonalTaskRepository
  photos: Pick<ReceiptPhotos, "replace" | "discardUnused">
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

  async list(user: AuthUser) {
    return withStatus(await this.read(user))
  }

  /** As `list`, without those finished. */
  async listOpen(user: AuthUser) {
    return withStatus(await this.deps.repository.list(user.id, new Date()))
  }

  /** Bills paid and receipts of `month`. */
  listPayments(user: AuthUser, month: string) {
    return this.deps.repository.listPayments(user.id, month)
  }

  /** See `PersonalTaskRepository`. */
  listBusinessYears(user: AuthUser) {
    return this.deps.repository.listBusinessYears(user.id)
  }

  /** `newId`: see `asNewId`. */
  async add(user: AuthUser, rawInput: unknown, newId?: unknown) {
    const fields = await this.parse(user, rawInput)
    await this.limit(`task:add:${user.id}`, 200)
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
    const fields = await this.parse(user, rawInput, task)
    mustApply(await this.deps.repository.update(user.id, task, fields))
  }

  /**
   * Answers with the next date, or null when it does not repeat. `seenDueOn`
   * keeps a second press, or another tab, from finishing that one as well. A
   * bill needs `rawPayment`, what was paid and when.
   */
  async complete(
    user: AuthUser,
    taskId: unknown,
    seenDueOn: unknown,
    rawPayment?: unknown
  ) {
    const { repository } = this.deps
    const now = new Date()
    const task = await this.findOpen(user, taskId, seenDueOn)
    const paid = task.isBill ? parsePayment(rawPayment) : null
    const next = nextDueOn(task, inMalaysia(now).day)
    await this.deps.photos.replace(
      user,
      { userId: user.id },
      paid ? (rawPayment as PaymentInput).photo : undefined,
      null,
      async (photoId) => {
        const payment = paid && { ...paid, photoId }
        mustApply(
          next
            ? await repository.completeOnce(user.id, task, next, payment)
            : await repository.update(user.id, task, {
                completedAt: now,
                ...payment,
              })
        )
      }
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
    if (task.photoId) {
      throw hasPhoto()
    }
    mustApply(
      await this.deps.repository.update(user.id, task, {
        completedAt: null,
        paidOn: null,
      })
    )
  }

  /** As in `TaskService`. */
  async addReceipt(user: AuthUser, raw: unknown, newId?: unknown) {
    const businessId = await this.findBusiness(user, raw)
    const receipt = parseReceipt(raw, businessId !== null)
    await this.limit(`task:add:${user.id}`, 200)
    await this.deps.photos.replace(
      user,
      { userId: user.id },
      (raw as PaymentInput).photo,
      null,
      (photoId) =>
        this.deps.repository.add(
          user.id,
          { ...asPaidTask(receipt), businessId, photoId },
          asNewId(newId)
        )
    )
  }

  /** As in `TaskService`. */
  async editPayment(
    user: AuthUser,
    taskId: unknown,
    rawSeen: unknown,
    raw: unknown
  ) {
    const task = await this.findPayment(user, taskId, rawSeen)
    const businessId = await this.findBusiness(user, raw)
    const { title, ...payment } = parseReceipt(raw, businessId !== null)
    await this.deps.photos.replace(
      user,
      { userId: user.id },
      (raw as PaymentInput).photo,
      task.photoId,
      async (photoId) =>
        mustApply(
          await this.deps.repository.update(user.id, task, {
            ...payment,
            businessId,
            photoId,
            ...(task.isReceipt
              ? { title, dueOn: payment.paidOn }
              : { items: null, details: null }),
          })
        )
    )
  }

  async removePayment(user: AuthUser, taskId: unknown, rawSeen: unknown) {
    await this.discard(user, await this.findPayment(user, taskId, rawSeen))
  }

  async remove(user: AuthUser, taskId: unknown) {
    await this.discard(user, await this.find(user, taskId))
  }

  private async discard(user: AuthUser, task: Task) {
    mustApply(await this.deps.repository.remove(user.id, task.id))
    await this.deps.photos.discardUnused({ userId: user.id }, task.photoId)
  }

  private async findPayment(user: AuthUser, taskId: unknown, rawSeen: unknown) {
    await this.limit(`task:change:${user.id}`, 500)
    const seen = (rawSeen ?? {}) as Partial<SeenPayment>
    const month = seen.paidOn?.slice?.(0, 7)
    const task =
      isMonth(month) &&
      (await this.deps.repository.listPayments(user.id, month)).find((each) =>
        isSeenPayment(each, taskId, seen)
      )
    if (!task) {
      throw changed()
    }
    return task
  }

  private async parse(user: AuthUser, raw: unknown, before?: Task) {
    const fields = (raw ?? {}) as Record<string, unknown>
    const when = parseWhen(fields, before)
    const businessId =
      fields.isBill === true ? await this.findBusiness(user, raw) : null
    return {
      title: parseTitle(fields.title),
      ...when,
      ...parseBill(fields, when.dueOn, businessId !== null),
      businessId,
    }
  }

  /** Null for oneself. The database refuses someone else's as well. */
  private async findBusiness(user: AuthUser, raw: unknown) {
    const { businessId } = (raw ?? {}) as Record<string, unknown>
    if (businessId === undefined || businessId === null) {
      return null
    }
    if (
      typeof businessId !== "string" ||
      !(await this.deps.repository.hasBusiness(user.id, businessId))
    ) {
      throw new AppError(
        "task.business.not_found",
        "Perniagaan ini tidak dijumpai. Muat semula halaman dan cuba lagi."
      )
    }
    return businessId
  }

  private async limit(key: string, perDay: number) {
    if (!(await this.deps.limiter.allow(key, perDay, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
  }

  private read(user: AuthUser) {
    return this.deps.repository.list(
      user.id,
      new Date(Date.now() - FINISHED_MS)
    )
  }

  /** Every change begins here or in `findPayment`, so both are counted. */
  private async find(user: AuthUser, taskId: unknown) {
    await this.limit(`task:change:${user.id}`, 500)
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

function withStatus(tasks: Task[]): ListedTask[] {
  const now = new Date()
  return tasks.map((task) => ({ ...task, status: statusOf(task, now) }))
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
