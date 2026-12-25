import { AppError } from "../../../shared/lib/app-error.ts"
import { formatTime } from "../../../shared/lib/days.ts"
import { formatSen } from "../../../shared/lib/format-money.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManagePersons } from "../../circles/lib/permissions.ts"
import type {
  CircleRepository,
  MemberRef,
} from "../../circles/repositories/circle-repository.ts"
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
import { categoryLabel } from "../lib/categories.ts"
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
import { describeRepeat, nextDueOn } from "../lib/repeat.ts"
import { statusOf } from "../lib/status.ts"
import type { TaskRepository } from "../repositories/task-repository.ts"
import type {
  ListedTask,
  Payment,
  PaymentInput,
  SeenPayment,
  SeenTask,
  Task,
} from "../types/task.ts"
import type { ReceiptPhotos } from "./receipt-photos.ts"

const DAY = 24 * 60 * 60_000
/** Finished tasks stay on the list this long. */
const FINISHED_MS = 30 * DAY
const DETAILS = [
  "title",
  "personId",
  "dueAt",
  "repeat",
  "weekdays",
  "isBill",
  "amountSen",
  "category",
] as const
const EVERYONE = "seluruh keluarga"

type Dependencies = {
  repository: TaskRepository
  circles: Pick<CircleRepository, "findForUser" | "listMembers">
  persons: Pick<PersonRepository, "list">
  photos: Pick<ReceiptPhotos, "replace" | "discardUnused">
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
  async list(user: AuthUser, circleId: unknown) {
    return this.listSince(user, circleId, new Date(Date.now() - FINISHED_MS))
  }

  /** As `list`, without those finished. */
  async listOpen(user: AuthUser, circleId: unknown) {
    return this.listSince(user, circleId, new Date())
  }

  private async listSince(
    user: AuthUser,
    circleId: unknown,
    since: Date
  ): Promise<ListedTask[]> {
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    if (!circle) {
      return []
    }
    const now = new Date()
    return (await this.deps.repository.list(circle.id, since)).map((task) => ({
      ...task,
      status: statusOf(task, now),
    }))
  }

  /** Bills paid and receipts of `month`, for every member, none for outsiders. */
  async listPayments(user: AuthUser, circleId: unknown, month: string) {
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    return circle ? this.deps.repository.listPayments(circle.id, month) : []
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
      throw tooMany()
    }
    const subject = [
      input.title,
      describeRepeat(input),
      input.isBill && describeBill(input),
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
    const actor = await this.toChange(user, circleId)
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
      (input.isBill !== task.isBill ||
        input.amountSen !== task.amountSen ||
        input.category !== task.category) &&
        (input.isBill ? describeBill(input) : "bukan lagi bil"),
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
    const actor = await this.toChange(user, circleId)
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
   * `seenDueOn` keeps a second press from finishing the next date as well. A
   * date still to come is fine: bills are often paid early.
   * Answers with that next date, or null when it does not repeat. A bill needs
   * `rawPayment`, what was paid and when.
   */
  async complete(
    user: AuthUser,
    circleId: unknown,
    taskId: unknown,
    seenDueOn: unknown,
    rawPayment?: unknown
  ) {
    const actor = await this.toChange(user, circleId)
    const task = await this.findOpen(actor.circleId, taskId)
    if (task.dueOn !== seenDueOn) {
      throw changed()
    }
    const paid = task.isBill ? parsePayment(rawPayment) : null
    const next = nextDueOn(task, inMalaysia(new Date()).day)
    await this.deps.photos.replace(
      user,
      actor,
      paid ? (rawPayment as PaymentInput).photo : undefined,
      null,
      async (photoId) => {
        const payment = paid && { ...paid, photoId }
        const ending = payment ? `, ${describePayment(payment)}` : ""
        mustApply(
          next
            ? await this.deps.repository.completeOnce(
                actor,
                task,
                next,
                `${task.title}, ${task.dueOn}${ending}`,
                payment
              )
            : await this.deps.repository.update(
                actor,
                task,
                {
                  completedAt: new Date(),
                  completedBy: actor.userId,
                  ...payment,
                },
                "task_completed",
                `${task.title}${ending}`
              )
        )
      }
    )
    return next
  }

  async reopen(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await this.toChange(user, circleId)
    const task = await this.find(actor.circleId, taskId)
    if (!task.completedAt) {
      throw changed()
    }
    if (task.photoId) {
      throw hasPhoto()
    }
    mustApply(
      await this.deps.repository.update(
        actor,
        task,
        { completedAt: null, completedBy: null, paidOn: null },
        "task_reopened",
        task.title
      )
    )
  }

  /** Money spent without a bill first. `newId`: see `asNewId`. */
  async addReceipt(
    user: AuthUser,
    circleId: unknown,
    raw: unknown,
    newId?: unknown
  ) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const receipt = parseReceipt(raw)
    if (!(await this.deps.limiter.allow(`task:add:${user.id}`, 200, DAY))) {
      throw tooMany()
    }
    await this.deps.photos.replace(
      user,
      actor,
      (raw as PaymentInput).photo,
      null,
      async (photoId) =>
        mustApply(
          await this.deps.repository.add(
            actor,
            {
              ...asPaidTask(receipt),
              personId: null,
              assigneeId: null,
              completedBy: actor.userId,
              photoId,
            },
            describeReceipt(receipt),
            asNewId(newId)
          )
        )
    )
  }

  /**
   * A receipt by whoever added it, the owner and admins; a paid bill by anyone
   * who does tasks. `rawSeen` is the payment as the form showed it.
   */
  async editPayment(
    user: AuthUser,
    circleId: unknown,
    taskId: unknown,
    rawSeen: unknown,
    raw: unknown
  ) {
    const actor = await this.toChange(user, circleId)
    const task = await this.findPayment(actor.circleId, taskId, rawSeen)
    if (task.isReceipt) {
      this.mustManage(actor, task)
    }
    const { title, ...payment } = parseReceipt(raw)
    const after = {
      ...payment,
      title: task.isReceipt ? title : task.title,
      items: task.isReceipt ? payment.items : null,
      details: task.isReceipt ? payment.details : null,
    }
    await this.deps.photos.replace(
      user,
      actor,
      (raw as PaymentInput).photo,
      task.photoId,
      async (photoId) =>
        mustApply(
          await this.deps.repository.update(
            actor,
            task,
            {
              ...after,
              photoId,
              ...(task.isReceipt ? { dueOn: after.paidOn } : {}),
            },
            task.isReceipt ? "receipt_updated" : "task_updated",
            `${describeReceipt(after)}, sebelum ini ${describeReceipt(task as Receipt)}`
          )
        )
    )
  }

  /** Bills too, which leave the list of tasks after a while. As `remove`. */
  async removePayment(
    user: AuthUser,
    circleId: unknown,
    taskId: unknown,
    rawSeen: unknown
  ) {
    const actor = await this.toChange(user, circleId)
    const task = await this.findPayment(actor.circleId, taskId, rawSeen)
    await this.discard(actor, task)
  }

  /** Whoever added it, or the owner and admins. */
  async remove(user: AuthUser, circleId: unknown, taskId: unknown) {
    const actor = await this.toChange(user, circleId)
    await this.discard(actor, await this.find(actor.circleId, taskId))
  }

  /** Counted before anything else: every change fills the circle's history. */
  private async toChange(user: AuthUser, circleId: unknown) {
    if (!(await this.deps.limiter.allow(`task:change:${user.id}`, 500, DAY))) {
      throw tooMany()
    }
    return requireHelper(this.deps.circles, user, circleId)
  }

  private async discard(actor: MemberRef, task: Task) {
    this.mustManage(actor, task)
    mustApply(await this.deps.repository.remove(actor, task))
    await this.deps.photos.discardUnused(actor, task.photoId)
  }

  private mustManage(actor: MemberRef, task: Task) {
    if (task.createdBy !== actor.userId && !canManagePersons(actor.role)) {
      throw forbidden()
    }
  }

  private async findPayment(
    circleId: string,
    taskId: unknown,
    rawSeen: unknown
  ) {
    const seen = (rawSeen ?? {}) as Partial<SeenPayment>
    const month = seen.paidOn?.slice?.(0, 7)
    const task =
      isMonth(month) &&
      (await this.deps.repository.listPayments(circleId, month)).find((each) =>
        isSeenPayment(each, taskId, seen)
      )
    if (!task) {
      throw changed()
    }
    return task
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
      ...parseBill(fields, when.dueOn),
      personId: person?.id ?? null,
      assigneeId: assignee?.userId ?? null,
    }
    return { input, person, assignee }
  }
}

const tooMany = () =>
  new AppError(
    "rate_limit.exceeded",
    "Had hari ini sudah dicapai. Cuba lagi esok."
  )

const describeBill = ({
  amountSen,
  category,
}: Pick<Task, "amountSen" | "category">) =>
  [
    `bil ${categoryLabel(category!)}`,
    amountSen && `kira-kira ${formatSen(amountSen)}`,
  ]
    .filter(Boolean)
    .join(" ")
type Receipt = ReturnType<typeof parseReceipt>
const describeReceipt = ({
  title,
  category,
  amountSen,
  paidOn,
}: Omit<Receipt, "items" | "details">) =>
  `${title}, ${categoryLabel(category)}, ${formatSen(amountSen)} pada ${paidOn}`
const describePayment = ({ amountSen, paidOn }: Omit<Payment, "photoId">) =>
  `${formatSen(amountSen)} dibayar pada ${paidOn}`
