import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  personalTasks,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { Circle } from "../../circles/types/circle.ts"
import { sortMyTasks } from "../lib/my-tasks.ts"
import { D1PersonalTaskRepository } from "../repositories/d1-personal-task-repository.ts"
import type { ListedTask } from "../types/task.ts"
import { PersonalTaskService } from "./personal-task-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: PersonalTaskService
let owner: AuthUser
let other: AuthUser

const DAY = 24 * 60 * 60_000
const CHANGED = (error: unknown) =>
  (error as { code?: string }).code === "task.changed"
const dayFromNow = (days: number) =>
  inMalaysia(new Date(Date.now() + days * DAY)).day
const input = (change: object = {}) => ({
  title: "Bayar cukai",
  dueOn: null,
  dueAt: null,
  repeat: null,
  weekdays: null,
  ...change,
})

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
  service = new PersonalTaskService({
    repository: new D1PersonalTaskRepository(db),
    limiter: new RateLimiter(db),
  })
})
after(() => dispose())
beforeEach(async () => {
  await db.delete(users)
  const rows = await db
    .insert(users)
    .values(
      ["along", "angah"].map((name) => ({
        email: `${name}@example.com`,
        displayName: name,
      }))
    )
    .returning()
  ;[owner, other] = rows.map((row) => ({ ...row, isSuperAdmin: false }))
})

test("nobody else sees or changes them, a super admin neither", async () => {
  await service.add(owner, input())
  const [task] = await service.list(owner)
  assert.equal(task.status, "assigned")
  for (const stranger of [other, { ...other, isSuperAdmin: true }]) {
    assert.deepEqual(await service.list(stranger), [])
    await assert.rejects(
      service.edit(stranger, task.id, input(), null),
      CHANGED
    )
    await assert.rejects(service.complete(stranger, task.id, null), CHANGED)
    await assert.rejects(service.reopen(stranger, task.id), CHANGED)
    await assert.rejects(service.remove(stranger, task.id), CHANGED)
  }
  await service.remove(owner, task.id)
  assert.deepEqual(await db.select().from(personalTasks), [])
})

test("wrong input is refused", async () => {
  for (const wrong of [
    null,
    input({ title: " " }),
    input({ dueAt: "08:00" }),
    input({ repeat: "monthly" }),
    input({ repeat: "weekly", weekdays: "8" }),
  ]) {
    await assert.rejects(service.add(owner, wrong))
  }
  assert.deepEqual(await service.list(owner), [])
})

test("one that repeats moves on once, and leaves a finished copy", async () => {
  const today = dayFromNow(0)
  await service.add(owner, input({ dueOn: today, repeat: "monthly" }))
  const [task] = await service.list(owner)
  const presses = await Promise.allSettled(
    [1, 2, 3].map(() => service.complete(owner, task.id, today))
  )
  assert.equal(presses.filter(({ status }) => status === "fulfilled").length, 1)
  const [open, copy, ...rest] = await service.list(owner)
  assert.deepEqual(rest, [])
  assert.ok(open.dueOn! > today)
  assert.equal(open.repeatFrom, today)
  assert.deepEqual(
    [copy.status, copy.dueOn, copy.repeat],
    ["done", today, null]
  )
  // An old form does not bring the finished date back.
  await assert.rejects(service.edit(owner, task.id, input(), today), CHANGED)
  await service.reopen(owner, copy.id)
  assert.equal((await service.list(owner)).length, 2)
})

test("finished ones are gone after 30 days", async () => {
  await service.add(owner, input({ title: "Lama" }))
  const [old] = await service.list(owner)
  await service.complete(owner, old.id, null)
  await db
    .update(personalTasks)
    .set({ completedAt: new Date(Date.now() - 31 * DAY) })
    .where(eq(personalTasks.id, old.id))
  assert.deepEqual(await service.list(owner), [])

  await service.add(owner, input({ title: "Baru" }))
  const [fresh] = await service.list(owner)
  await service.complete(owner, fresh.id, null)
  assert.deepEqual(
    (await db.select().from(personalTasks)).map(({ title }) => title),
    ["Baru"]
  )
})

test("home: mine from everywhere, and free ones I may take", () => {
  const task = (id: string, change: Partial<ListedTask>) =>
    ({
      id,
      dueOn: null,
      dueAt: null,
      status: "assigned",
      ...change,
    }) as ListedTask
  const circle = (id: string, role: Circle["role"]) => ({ id, name: id, role })
  const free = { assigneeId: null, status: "unassigned" as const }
  const { mine, free: open } = sortMyTasks(
    "me",
    [
      {
        circle: circle("a", "caregiver"),
        tasks: [
          task("later", { assigneeId: "me", dueOn: "2026-12-30" }),
          task("done", { assigneeId: "me", status: "done" }),
          task("theirs", { assigneeId: "x" }),
          task("free", free),
        ],
      },
      { circle: circle("b", "viewer"), tasks: [task("look", free)] },
    ],
    [
      task("own-done", { assigneeId: "me", status: "done" }),
      task("own", { assigneeId: "me" }),
      task("late", { assigneeId: "me", dueOn: "2026-12-01", status: "late" }),
    ]
  )
  assert.deepEqual(
    mine.map(({ id, circle }) => [id, circle?.id]),
    [
      ["late", undefined],
      ["later", "a"],
      ["own", undefined],
      ["own-done", undefined],
    ]
  )
  assert.deepEqual(
    open.map(({ id }) => id),
    ["free"]
  )
})

test("sent again after a lost signal, it is still one task", async () => {
  const id = crypto.randomUUID()
  await service.add(owner, input(), id)
  await service.add(owner, input(), id)
  // Someone else's id gives them nothing, and changes nothing.
  await service.add(other, input({ title: "Curi" }), id)
  assert.deepEqual(
    (await service.list(owner)).map(({ title }) => title),
    ["Bayar cukai"]
  )
  assert.deepEqual(await service.list(other), [])
})
