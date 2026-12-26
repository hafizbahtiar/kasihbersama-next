import {
  and,
  asc,
  between,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  personalTasks,
  taxProfiles,
} from "../../../infrastructure/database/schema/index.ts"
import type { Payment, Task } from "../types/task.ts"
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

  async hasBusiness(ownerId: string, businessId: string) {
    const rows = await this.db
      .select({ id: taxProfiles.id })
      .from(taxProfiles)
      .where(
        and(
          eq(taxProfiles.userId, ownerId),
          eq(taxProfiles.id, businessId),
          eq(taxProfiles.idType, "BRN")
        )
      )
    return rows.length > 0
  }

  async list(ownerId: string, since: Date): Promise<Task[]> {
    const rows = await this.db
      .select()
      .from(personalTasks)
      .where(
        and(
          eq(personalTasks.ownerId, ownerId),
          eq(personalTasks.isReceipt, false),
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
    return rows.map(toTask)
  }

  async listPayments(ownerId: string, month: string) {
    const rows = await this.db
      .select()
      .from(personalTasks)
      .where(
        and(
          eq(personalTasks.ownerId, ownerId),
          between(personalTasks.paidOn, `${month}-01`, `${month}-31`)
        )
      )
      .orderBy(desc(personalTasks.paidOn), desc(personalTasks.completedAt))
    return rows.map(toTask)
  }

  async listBusinessYears(ownerId: string) {
    const year = sql<string>`substr(${personalTasks.paidOn}, 1, 4)`
    return this.db
      .selectDistinct({ businessId: personalTasks.businessId, year })
      .from(personalTasks)
      .where(
        and(
          eq(personalTasks.ownerId, ownerId),
          isNotNull(personalTasks.businessId),
          isNotNull(personalTasks.paidOn)
        )
      )
      .orderBy(desc(year))
  }

  async add(
    ownerId: string,
    fields: PersonalTaskFields & PersonalTaskChange,
    id: string
  ) {
    await saveOnce(
      this.db,
      { table: personalTasks, id, isOwn: eq(personalTasks.ownerId, ownerId) },
      async () => {
        await this.db.insert(personalTasks).values({ id, ownerId, ...fields })
      },
      undefined
    )
  }

  async update(ownerId: string, task: Task, change: PersonalTaskChange) {
    const rows = await this.db
      .update(personalTasks)
      .set(change)
      .where(isUnchanged(ownerId, task))
      .returning({ id: personalTasks.id })
    return rows.length > 0
  }

  async completeOnce(
    ownerId: string,
    task: Task,
    nextDueOn: string,
    payment: Payment | null
  ) {
    // One transaction. The copy first, while the task still has its old date.
    const [, rows] = await this.db.batch([
      this.db.insert(personalTasks).select(sql`
        select ${crypto.randomUUID()}, owner_id, title, due_on, due_at, null,
          null, null, is_bill, ${payment?.amountSen ?? null},
          ${payment?.paidOn ?? null}, category, 0,
          ${payment?.photoId ?? null}, null, null, created_at, ${Date.now()}, business_id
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
          eq(personalTasks.isBill, false),
          lte(personalTasks.completedAt, before)
        )
      )
  }
}

const toTask = ({
  ownerId,
  ...task
}: typeof personalTasks.$inferSelect): Task => ({
  ...task,
  personId: null,
  personName: null,
  assigneeId: ownerId,
  assigneeName: null,
  createdBy: ownerId,
  completedByName: null,
})

const isUnchanged = (ownerId: string, task: Task) => {
  const { id, dueOn, completedAt, isBill, amountSen, paidOn } = task
  return and(
    eq(personalTasks.ownerId, ownerId),
    eq(personalTasks.id, id),
    eq(personalTasks.title, task.title),
    eq(personalTasks.isReceipt, task.isReceipt),
    sql`${personalTasks.dueOn} is ${dueOn}`,
    sql`${personalTasks.dueAt} is ${task.dueAt}`,
    sql`${personalTasks.repeat} is ${task.repeat}`,
    sql`${personalTasks.weekdays} is ${task.weekdays}`,
    sql`${personalTasks.repeatFrom} is ${task.repeatFrom}`,
    sql`${personalTasks.completedAt} is ${completedAt?.getTime() ?? null}`,
    eq(personalTasks.isBill, isBill),
    sql`${personalTasks.amountSen} is ${amountSen}`,
    sql`${personalTasks.paidOn} is ${paidOn}`,
    sql`${personalTasks.category} is ${task.category}`,
    sql`${personalTasks.businessId} is ${task.businessId ?? null}`,
    sql`${personalTasks.photoId} is ${task.photoId}`,
    sql`${personalTasks.items} is ${task.items && JSON.stringify(task.items)}`,
    sql`${personalTasks.details} is ${task.details && JSON.stringify(task.details)}`
  )
}
