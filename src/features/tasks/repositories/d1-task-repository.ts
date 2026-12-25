import {
  and,
  asc,
  between,
  desc,
  eq,
  gt,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  persons,
  tasks,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { formatSen } from "../../../shared/lib/format-money.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  canBeGiven,
  holds,
  isPersonOrAll,
  recordChange,
} from "../../circles/repositories/record-change.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Payment, Task } from "../types/task.ts"
import type {
  TaskChange,
  TaskFields,
  TaskRepository,
} from "./task-repository.ts"

/** As the column keeps it. */
const asJson = (value: Task["items"] | Task["details"] | undefined) =>
  value ? JSON.stringify(value) : null

export class D1TaskRepository implements TaskRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(circleId: string, since: Date) {
    return this.select()
      .where(
        and(
          eq(tasks.circleId, circleId),
          eq(tasks.isReceipt, false),
          isNull(persons.deletedAt),
          or(isNull(tasks.completedAt), gt(tasks.completedAt, since))
        )
      )
      .orderBy(
        // Open first, the soonest on top and those without a date after.
        sql`${tasks.completedAt} is not null`,
        desc(tasks.completedAt),
        sql`${tasks.dueOn} is null`,
        asc(tasks.dueOn),
        asc(tasks.dueAt),
        asc(tasks.createdAt)
      )
  }

  // Also for a person who was removed: the money was still spent.
  async listPayments(circleId: string, month: string) {
    return this.select()
      .where(
        and(
          eq(tasks.circleId, circleId),
          between(tasks.paidOn, `${month}-01`, `${month}-31`)
        )
      )
      .orderBy(desc(tasks.paidOn), desc(tasks.completedAt))
  }

  private select() {
    const assignees = alias(users, "assignees")
    const finishers = alias(users, "finishers")
    return this.db
      .select({
        id: tasks.id,
        title: tasks.title,
        personId: tasks.personId,
        personName: persons.fullName,
        dueOn: tasks.dueOn,
        dueAt: tasks.dueAt,
        repeat: tasks.repeat,
        weekdays: tasks.weekdays,
        repeatFrom: tasks.repeatFrom,
        isBill: tasks.isBill,
        amountSen: tasks.amountSen,
        paidOn: tasks.paidOn,
        category: tasks.category,
        isReceipt: tasks.isReceipt,
        photoId: tasks.photoId,
        items: tasks.items,
        details: tasks.details,
        assigneeId: tasks.assigneeId,
        assigneeName: assignees.displayName,
        createdBy: tasks.createdBy,
        completedAt: tasks.completedAt,
        completedByName: finishers.displayName,
      })
      .from(tasks)
      .leftJoin(persons, eq(persons.id, tasks.personId))
      .leftJoin(assignees, eq(assignees.id, tasks.assigneeId))
      .leftJoin(finishers, eq(finishers.id, tasks.completedBy))
  }

  async add(
    actor: MemberRef,
    input: TaskFields & TaskChange,
    subject: string,
    id = crypto.randomUUID() as string
  ) {
    const { circleId, userId: actorId } = actor
    const { title, personId, dueOn, dueAt, assigneeId } = input
    const { repeat, weekdays, repeatFrom, isBill, amountSen } = input
    const { category, paidOn = null, photoId = null, isReceipt } = input
    const { completedAt, completedBy = null, items, details } = input
    return saveOnce(
      this.db,
      {
        table: tasks,
        id,
        isOwn: and(eq(tasks.circleId, circleId), eq(tasks.createdBy, actorId)),
      },
      () =>
        recordChange(
          this.db,
          {
            circleId,
            actorId,
            action: isReceipt ? "receipt_added" : "task_added",
            subject,
          },
          sql`${holds(actor)} and ${isPersonOrAll(circleId, personId)}
        and ${canBeGiven(circleId, assigneeId)}`,
          (recorded) => [
            this.db.insert(tasks).select(sql`
          select ${id}, ${circleId}, ${personId}, ${title},
            ${dueOn}, ${dueAt}, ${repeat}, ${weekdays}, ${repeatFrom},
            ${Number(isBill)}, ${amountSen}, ${paidOn}, ${category},
            ${Number(isReceipt ?? false)}, ${photoId}, ${asJson(items)}, ${asJson(details)},
            ${assigneeId}, ${actorId},
            ${Date.now()}, ${completedAt?.getTime() ?? null}, ${completedBy}
          where ${recorded}`),
          ]
        ),
      true
    )
  }

  async update(
    actor: MemberRef,
    task: Task,
    change: TaskChange,
    action: CircleAction,
    subject: string
  ) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action, subject },
      sql`${holds(actor)} and ${this.isUnchanged(circleId, task)}
        and ${isPersonOrAll(
          circleId,
          change.personId === undefined ? task.personId : change.personId
        )}
        and ${canBeGiven(circleId, change.assigneeId ?? null)}`,
      (recorded) => [
        this.db
          .update(tasks)
          .set(change)
          .where(this.isRow(circleId, task.id, recorded)),
      ]
    )
  }

  async completeOnce(
    actor: MemberRef,
    task: Task,
    nextDueOn: string,
    subject: string,
    payment: Payment | null
  ) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "task_completed", subject },
      sql`${holds(actor)} and ${this.isUnchanged(circleId, task)}`,
      (recorded) => [
        this.db.insert(tasks).select(sql`
          select ${crypto.randomUUID()}, circle_id, person_id, title, due_on,
            due_at, null, null, null, is_bill, ${payment?.amountSen ?? null},
            ${payment?.paidOn ?? null}, category, 0, ${payment?.photoId ?? null},
            null, null, assignee_id, created_by, created_at,
            ${Date.now()}, ${actorId}
          from tasks where ${this.isRow(circleId, task.id, recorded)}`),
        this.db
          .update(tasks)
          .set({ dueOn: nextDueOn })
          .where(this.isRow(circleId, task.id, recorded)),
      ]
    )
  }

  async remove(actor: MemberRef, task: Task) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      {
        circleId,
        actorId,
        action: task.isReceipt ? "receipt_removed" : "task_removed",
        subject: task.paidOn
          ? `${task.title}, ${formatSen(task.amountSen!)}`
          : task.title,
      },
      sql`${holds(actor)} and ${this.isUnchanged(circleId, task)}`,
      (recorded) => [
        this.db.delete(tasks).where(this.isRow(circleId, task.id, recorded)),
      ]
    )
  }

  private isRow(circleId: string, id: string, recorded: SQL) {
    return and(eq(tasks.circleId, circleId), eq(tasks.id, id), recorded)
  }

  private isUnchanged(circleId: string, task: Task) {
    const { id, assigneeId, dueOn, completedAt } = task
    const { isBill, amountSen, paidOn, category, photoId } = task
    const { title, personId, dueAt, repeat, weekdays, repeatFrom } = task
    return sql`exists (
      select 1 from tasks t where t.id = ${id} and t.circle_id = ${circleId}
        and t.assignee_id is ${assigneeId} and t.due_on is ${dueOn}
        and t.completed_at is ${completedAt?.getTime() ?? null}
        and t.is_bill = ${Number(isBill)} and t.amount_sen is ${amountSen}
        and t.paid_on is ${paidOn} and t.category is ${category}
        and t.photo_id is ${photoId} and t.items is ${asJson(task.items)}
        and t.details is ${asJson(task.details)}
        and t.title = ${title} and t.person_id is ${personId}
        and t.due_at is ${dueAt} and t.repeat is ${repeat}
        and t.weekdays is ${weekdays} and t.repeat_from is ${repeatFrom}
        and t.is_receipt = ${Number(task.isReceipt)}
    )`
  }
}
