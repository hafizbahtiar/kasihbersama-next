import { and, asc, desc, eq, gt, isNull, lte, or, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import { personalTasks } from "../../../infrastructure/database/schema/index.ts"
import type { Task } from "../types/task.ts"
import type {
  PersonalTaskChange,
  PersonalTaskFields,
  PersonalTaskRepository,
} from "./personal-task-repository.ts"

export class D1PersonalTaskRepository implements PersonalTaskRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(ownerId: string, since: Date): Promise<Task[]> {
    const rows = await this.db
      .select()
      .from(personalTasks)
      .where(
        and(
          eq(personalTasks.ownerId, ownerId),
          or(
            isNull(personalTasks.completedAt),
            gt(personalTasks.completedAt, since)
          )
        )
      )
      .orderBy(
        sql`${personalTasks.completedAt} is not null`,
        desc(personalTasks.completedAt),
        sql`${personalTasks.dueOn} is null`,
        asc(personalTasks.dueOn),
        asc(personalTasks.dueAt),
        asc(personalTasks.createdAt)
      )
    return rows.map(({ ownerId, ...task }) => ({
      ...task,
      personId: null,
      personName: null,
      assigneeId: ownerId,
      assigneeName: null,
      createdBy: ownerId,
      completedByName: null,
    }))
  }

  async add(ownerId: string, fields: PersonalTaskFields, id: string) {
    await saveOnce(async () => {
      await this.db.insert(personalTasks).values({ id, ownerId, ...fields })
    }, undefined)
  }

  async update(ownerId: string, task: Task, change: PersonalTaskChange) {
    const rows = await this.db
      .update(personalTasks)
      .set(change)
      .where(isUnchanged(ownerId, task))
      .returning({ id: personalTasks.id })
    return rows.length > 0
  }

  async completeOnce(ownerId: string, task: Task, nextDueOn: string) {
    // One transaction. The copy first, while the task still has its old date.
    const [, rows] = await this.db.batch([
      this.db.insert(personalTasks).select(sql`
        select ${crypto.randomUUID()}, owner_id, title, due_on, due_at, null,
          null, null, created_at, ${Date.now()}
        from personal_tasks where ${isUnchanged(ownerId, task)}`),
      this.db
        .update(personalTasks)
        .set({ dueOn: nextDueOn })
        .where(isUnchanged(ownerId, task))
        .returning({ id: personalTasks.id }),
    ])
    return rows.length > 0
  }

  async remove(ownerId: string, id: string) {
    const rows = await this.db
      .delete(personalTasks)
      .where(and(eq(personalTasks.ownerId, ownerId), eq(personalTasks.id, id)))
      .returning({ id: personalTasks.id })
    return rows.length > 0
  }

  async removeFinished(ownerId: string, before: Date) {
    await this.db
      .delete(personalTasks)
      .where(
        and(
          eq(personalTasks.ownerId, ownerId),
          lte(personalTasks.completedAt, before)
        )
      )
  }
}

const isUnchanged = (ownerId: string, { id, dueOn, completedAt }: Task) =>
  and(
    eq(personalTasks.ownerId, ownerId),
    eq(personalTasks.id, id),
    sql`${personalTasks.dueOn} is ${dueOn}`,
    sql`${personalTasks.completedAt} is ${completedAt?.getTime() ?? null}`
  )
