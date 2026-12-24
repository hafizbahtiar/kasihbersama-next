import { and, asc, desc, eq, gt, isNull, or, sql, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  persons,
  tasks,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import {
  canBeGiven,
  holds,
  isPerson,
  recordChange,
} from "../../circles/repositories/record-change.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Task, TaskInput } from "../types/task.ts"
import type { TaskChange, TaskRepository } from "./task-repository.ts"

const isPersonOrAll = (circleId: string, personId: string | null) =>
  personId === null ? sql`true` : isPerson(circleId, personId)

export class D1TaskRepository implements TaskRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(circleId: string, since: Date) {
    const assignees = alias(users, "assignees")
    const finishers = alias(users, "finishers")
    return this.db
      .select({
        id: tasks.id,
        title: tasks.title,
        personId: tasks.personId,
        personName: persons.fullName,
        dueOn: tasks.dueOn,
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
      .where(
        and(
          eq(tasks.circleId, circleId),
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
        asc(tasks.createdAt)
      )
  }

  async add(actor: MemberRef, input: TaskInput, subject: string) {
    const { circleId, userId: actorId } = actor
    const { title, personId, dueOn, assigneeId } = input
    return recordChange(
      this.db,
      { circleId, actorId, action: "task_added", subject },
      sql`${holds(actor)} and ${isPersonOrAll(circleId, personId)}
        and ${canBeGiven(circleId, assigneeId)}`,
      (recorded) => [
        this.db.insert(tasks).select(sql`
          select ${crypto.randomUUID()}, ${circleId}, ${personId}, ${title},
            ${dueOn}, ${assigneeId}, ${actorId}, ${Date.now()}, null, null
          where ${recorded}`),
      ]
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

  async remove(actor: MemberRef, task: Task) {
    const { circleId, userId: actorId } = actor
    return recordChange(
      this.db,
      { circleId, actorId, action: "task_removed", subject: task.title },
      sql`${holds(actor)} and ${this.isUnchanged(circleId, task)}`,
      (recorded) => [
        this.db.delete(tasks).where(this.isRow(circleId, task.id, recorded)),
      ]
    )
  }

  private isRow(circleId: string, id: string, recorded: SQL) {
    return and(eq(tasks.circleId, circleId), eq(tasks.id, id), recorded)
  }

  private isUnchanged(circleId: string, { id, assigneeId, completedAt }: Task) {
    return sql`exists (
      select 1 from tasks t where t.id = ${id} and t.circle_id = ${circleId}
        and t.assignee_id is ${assigneeId}
        and t.completed_at is ${completedAt?.getTime() ?? null}
    )`
  }
}
