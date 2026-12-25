import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circleEvents,
  circleMembers,
  circles,
  persons,
  rateLimits,
  tasks,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import { D1PersonRepository } from "../../persons/repositories/d1-person-repository.ts"
import { firstOn, isDueOn, nextDueOn } from "../lib/repeat.ts"
import { needsAttention, statusOf } from "../lib/status.ts"
import { D1TaskRepository } from "../repositories/d1-task-repository.ts"
import type { Repeat } from "../types/task.ts"
import { TaskService } from "./task-service.ts"

let db: Database
let dispose: () => Promise<void>
let circleRepository: D1CircleRepository
let service: TaskService
let owner: AuthUser
let caregiver: AuthUser
let helper: AuthUser
let viewer: AuthUser
let outsider: AuthUser
let circleId: string
let personId: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const CHANGED = code("circle.changed")
const FORBIDDEN = code("circle.forbidden")

const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const input = (change: object = {}) => ({
  title: "Hantar mak ke klinik",
  personId,
  dueOn: null as string | null,
  dueAt: null as string | null,
  repeat: null as Repeat | null,
  weekdays: null as string | null,
  repeatFrom: null as string | null,
  assigneeId: null as string | null,
  ...change,
})
const add = async (user: AuthUser, change: object = {}) => {
  await service.add(user, circleId, input(change))
  const [row] = await db.select().from(tasks)
  return row.id
}
const only = async () => (await service.list(owner, circleId))[0]
const history = async () =>
  (await db.select().from(circleEvents))
    .filter(({ action }) => action.startsWith("task_"))
    .map(({ action, subject }) => `${action}: ${subject}`)
const ref = (user: AuthUser, role: CircleRole): MemberRef => ({
  circleId,
  userId: user.id,
  role,
  displayName: user.displayName,
})
/** As a form shows a task without a date that nobody has. */
const FREE = { assigneeId: null, dueOn: null }
const refusedAll = async (
  attempts: Promise<unknown>[],
  isExpected: (error: unknown) => boolean
) => {
  for (const result of await Promise.allSettled(attempts)) {
    assert.ok(result.status === "rejected" && isExpected(result.reason))
  }
}
const attempts = (user: AuthUser, circle: string, id: string) => [
  service.add(user, circle, input()),
  service.edit(user, circle, id, input({ title: "Lain" }), FREE),
  service.take(user, circle, id),
  service.complete(user, circle, id, null),
  service.reopen(user, circle, id),
  service.remove(user, circle, id),
]

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([db.delete(users), db.delete(rateLimits)])
  circleRepository = new D1CircleRepository(db)
  service = new TaskService({
    repository: new D1TaskRepository(db),
    circles: circleRepository,
    persons: new D1PersonRepository(db),
    limiter: new RateLimiter(db),
  })
  owner = await addUser("pemilik")
  caregiver = await addUser("penjaga")
  helper = await addUser("pembantu")
  viewer = await addUser("pemerhati")
  outsider = await addUser("orang-luar")
  circleId = (await circleRepository.create("Keluarga", owner.id, 9))!
  await db.insert(circleMembers).values([
    { circleId, userId: caregiver.id, role: "caregiver" },
    { circleId, userId: helper.id, role: "caregiver" },
    { circleId, userId: viewer.id, role: "viewer" },
  ])
  const [mak] = await db
    .insert(persons)
    .values({ circleId, fullName: "Mak" })
    .returning()
  personId = mak.id
})

test("add, take, finish and reopen; each step is recorded", async () => {
  const id = await add(owner, { title: " Beli  ubat\u202e ❤️ " })
  assert.equal((await only()).status, "unassigned")
  await service.take(caregiver, circleId, id)
  assert.equal((await only()).assigneeName, "penjaga")
  await service.complete(helper, circleId, id, null)
  const [seen] = await service.list(viewer, circleId)
  assert.equal(seen.status, "done")
  assert.equal(seen.completedByName, "pembantu")
  await service.reopen(caregiver, circleId, id)
  assert.equal((await only()).status, "assigned")
  await service.edit(
    owner,
    circleId,
    id,
    input({ title: "Beli ubat", dueOn: "2099-02-28", assigneeId: helper.id }),
    { assigneeId: caregiver.id, dueOn: null }
  )
  const task = await only()
  assert.deepEqual(
    [task.title, task.dueOn, task.assigneeName, task.personName],
    ["Beli ubat", "2099-02-28", "pembantu", "Mak"]
  )
  await service.remove(owner, circleId, id)
  assert.equal(await only(), undefined)
  assert.deepEqual((await history()).map((line) => line.split(":")[0]).sort(), [
    "task_added",
    "task_completed",
    "task_removed",
    "task_reopened",
    "task_taken",
    "task_updated",
  ])
})

test("viewers and outsiders change nothing", async () => {
  const id = await add(owner)
  await refusedAll(attempts(viewer, circleId, id), FORBIDDEN)
  for (const user of [outsider, { ...outsider, isSuperAdmin: true }]) {
    await refusedAll(attempts(user, circleId, id), code("circle.not_found"))
    assert.deepEqual(await service.list(user, circleId), [])
  }
  // Nor from a circle of their own.
  const own = (await circleRepository.create("Lain", outsider.id, 9))!
  await refusedAll(attempts(outsider, own, id), CHANGED)
  assert.equal((await only()).status, "unassigned")
  assert.equal((await history()).length, 1)
})

test("caregivers remove only what they added", async () => {
  const id = await add(caregiver)
  await assert.rejects(service.remove(helper, circleId, id), FORBIDDEN)
  await service.remove(caregiver, circleId, id)
  const other = await add(caregiver)
  await service.remove(owner, circleId, other)
  assert.equal(await only(), undefined)
})

test("of two people taking a task, one gets it", async () => {
  const id = await add(owner)
  const results = await Promise.allSettled([
    service.take(caregiver, circleId, id),
    service.take(helper, circleId, id),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  const { assigneeId } = await only()
  // An old form does not take it from them.
  await assert.rejects(
    service.edit(owner, circleId, id, input(), FREE),
    CHANGED
  )
  await assert.rejects(service.take(owner, circleId, id), code("task.taken"))
  assert.equal((await only()).assigneeId, assigneeId)
  // Finished twice at once is finished once.
  const finished = await Promise.allSettled([
    service.complete(caregiver, circleId, id, null),
    service.complete(helper, circleId, id, null),
  ])
  assert.equal(finished.filter((r) => r.status === "fulfilled").length, 1)
})

test("a task cannot be for, or given to, someone from outside", async () => {
  const own = (await circleRepository.create("Lain", outsider.id, 9))!
  const [theirs] = await db
    .insert(persons)
    .values({ circleId: own, fullName: "Ayah" })
    .returning()
  await refusedAll(
    [
      service.add(owner, circleId, input({ personId: theirs.id })),
      service.add(owner, circleId, input({ assigneeId: outsider.id })),
      service.add(owner, circleId, input({ assigneeId: viewer.id })),
      service.add(owner, circleId, input({ assigneeId: undefined })),
    ],
    CHANGED
  )
  // The database refuses it too.
  await assert.rejects(async () =>
    db.insert(tasks).values({ circleId, title: "x", personId: theirs.id })
  )
  await assert.rejects(async () =>
    db
      .insert(tasks)
      .values({ circleId, title: "x", personId, assigneeId: outsider.id })
  )
})

test("whoever leaves or becomes a viewer gives their tasks back", async () => {
  await add(owner, { assigneeId: caregiver.id })
  await circleRepository.changeRole(
    ref(owner, "owner"),
    ref(caregiver, "caregiver"),
    "viewer"
  )
  assert.equal((await only()).status, "unassigned")

  const { id } = await only()
  await service.take(helper, circleId, id)
  await service.complete(helper, circleId, id, null)
  assert.equal(await circleRepository.leave(ref(helper, "caregiver")), true)
  const task = await only()
  assert.equal(task.assigneeId, null)
  assert.equal(task.completedByName, "pembantu")
  // The account itself can still be deleted.
  await db.delete(users).where(eq(users.id, helper.id))
})

test("a role lost after the check stops the change", async () => {
  await add(owner)
  const repository = new D1TaskRepository(db)
  const [task] = await repository.list(circleId, new Date(0))
  const stale = ref(caregiver, "caregiver")
  await db
    .update(circleMembers)
    .set({ role: "viewer" })
    .where(eq(circleMembers.userId, caregiver.id))
  const change = { assigneeId: caregiver.id }
  assert.equal(await repository.add(stale, input(), "x"), false)
  assert.equal(
    await repository.update(stale, task, change, "task_taken", "x"),
    false
  )
  assert.equal(await repository.remove(stale, task), false)
  assert.equal((await history()).length, 1)
})

test("tasks of a removed person or a deleted circle are gone", async () => {
  const id = await add(owner)
  await db.update(persons).set({ deletedAt: new Date() })
  assert.deepEqual(await service.list(owner, circleId), [])
  await assert.rejects(service.take(owner, circleId, id), CHANGED)
  await assert.rejects(service.add(owner, circleId, input()), CHANGED)
  await db.update(persons).set({ deletedAt: null })
  await db.update(circles).set({ deletedAt: new Date() })
  assert.deepEqual(await service.list(owner, circleId), [])
  await assert.rejects(
    service.take(owner, circleId, id),
    code("circle.not_found")
  )
})

test("titles and dates are checked", async () => {
  for (const title of ["", " \u200b ", "x".repeat(201), null, 5]) {
    await assert.rejects(
      service.add(owner, circleId, input({ title })),
      code("task.title.invalid")
    )
  }
  for (const dueOn of ["", "2026-02-30", "1999-01-01", "esok", 5, undefined]) {
    await assert.rejects(
      service.add(owner, circleId, input({ dueOn })),
      code("task.date.invalid")
    )
  }
  await assert.rejects(service.add(owner, circleId, null))
  await assert.rejects(async () =>
    db.insert(tasks).values({ circleId, personId, title: "x", dueOn: "esok" })
  )
})

test("a task is late only once its day is over in Malaysia", () => {
  const task = {
    completedAt: null,
    dueOn: "2026-12-24",
    assigneeId: null,
  } as Parameters<typeof statusOf>[0]
  assert.equal(statusOf(task, new Date("2026-12-24T15:59:00Z")), "unassigned")
  assert.equal(statusOf(task, new Date("2026-12-24T16:01:00Z")), "late")
})

test("a task may be for the whole family", async () => {
  const id = await add(owner, { title: "Bayar bil", personId: null })
  assert.equal((await only()).personName, null)
  const mak = input({ title: "Bayar bil" })
  await service.edit(owner, circleId, id, mak, FREE)
  assert.equal((await only()).personName, "Mak")
  await service.edit(owner, circleId, id, { ...mak, personId: null }, FREE)
  assert.equal((await only()).personId, null)
  await service.take(helper, circleId, id)
  await service.complete(helper, circleId, id, null)
  assert.deepEqual((await history()).slice(0, 3), [
    "task_added: Bayar bil, untuk seluruh keluarga",
    "task_updated: Bayar bil, untuk Mak",
    "task_updated: Bayar bil, untuk seluruh keluarga",
  ])
  // Leaving it out is a mistake, not the whole family.
  await assert.rejects(
    service.add(owner, circleId, input({ personId: undefined })),
    CHANGED
  )
})

test("late, due today and free tasks need attention", () => {
  const now = new Date("2026-12-24T01:00:00Z")
  const needs = (
    dueOn: string | null,
    assigneeId: string | null,
    done = false
  ) =>
    needsAttention(
      { dueOn, assigneeId, completedAt: done ? now : null } as Parameters<
        typeof needsAttention
      >[0],
      now
    )
  assert.ok(needs("2026-12-23", "a") && needs("2026-12-24", "a"))
  assert.ok(needs(null, null) && needs("2026-12-30", null))
  assert.ok(!needs("2026-12-25", "a") && !needs(null, "a"))
  assert.ok(!needs("2026-12-23", null, true))
})

test("busy tasks do not push role changes out of the history", async () => {
  const row = { circleId, actorId: caregiver.id, subject: "x" }
  for (let i = 0; i < 11; i++) {
    await db.insert(circleEvents).values(
      Array.from({ length: 10 }, (_, j) => ({
        ...row,
        action: "task_taken" as const,
        createdAt: new Date(Date.now() + 1000 + i * 10 + j),
      }))
    )
    await db.insert(circleEvents).values(
      Array.from({ length: 10 }, () => ({
        ...row,
        action: "task_reopened" as const,
        createdAt: new Date(Date.now() + 5000),
      }))
    )
  }
  const events = await circleRepository.listEvents(circleId)
  assert.equal(events.length, 201)
  assert.equal(events.at(-1)?.action, "created")
})

const rule = (
  repeat: Repeat,
  dueOn: string,
  weekdays: string | null = null,
  repeatFrom = dueOn
) => ({ repeat, dueOn, weekdays, repeatFrom })

test("the next date keeps to the rule, over short months and leap years", () => {
  const next = (task: ReturnType<typeof rule>, today = task.dueOn) =>
    nextDueOn(task, today)
  // Friday to Monday, on school days.
  assert.equal(next(rule("weekly", "2026-12-25", "12345")), "2026-12-28")
  // Missed school runs are over. A missed bill still has to be paid.
  const school = rule("weekly", "2026-12-07", "12345")
  assert.equal(next(school, "2026-12-24"), "2026-12-24")
  assert.equal(next(rule("monthly", "2026-01-15"), "2026-04-01"), "2026-02-15")
  // Done early, it does not come back for the same date.
  assert.equal(next(rule("monthly", "2026-01-15"), "2026-01-02"), "2026-02-15")
  // The 31st is not lost after February.
  assert.equal(next(rule("monthly", "2027-01-31")), "2027-02-28")
  assert.equal(
    next(rule("monthly", "2027-02-28", null, "2027-01-31")),
    "2027-03-31"
  )
  assert.equal(next(rule("yearly", "2024-02-29")), "2025-02-28")
  assert.equal(
    next(rule("yearly", "2027-02-28", null, "2024-02-29")),
    "2028-02-29"
  )
  assert.equal(next(rule("yearly", "2026-12-31")), "2027-12-31")
  assert.equal(firstOn(school, "2026-12-26"), "2026-12-28")
})

test("a repeating task is due on its date and those after it", () => {
  const today = "2026-12-24"
  const bill = rule("monthly", "2026-11-15")
  const due = (task: ReturnType<typeof rule>, day: string) =>
    isDueOn(task, day, today)
  assert.ok(due(bill, "2026-11-15") && due(bill, "2026-12-15"))
  assert.ok(!due(bill, "2026-10-15") && !due(bill, "2026-12-16"))
  const school = rule("weekly", "2026-12-21", "12345")
  assert.ok(due(school, "2026-12-21") && due(school, "2026-12-24"))
  assert.ok(!due(school, "2026-12-22") && !due(school, "2026-12-26"))
})

test("finishing one that repeats moves it on, and can be undone", async () => {
  const first = "2090-01-31"
  const id = await add(owner, {
    title: "Bayar bil",
    dueOn: first,
    dueAt: "09:00",
    repeat: "monthly",
    assigneeId: caregiver.id,
  })
  // Pressed twice, or by two people, it is one payment and not two.
  const results = await Promise.allSettled([
    service.complete(caregiver, circleId, id, first),
    service.complete(helper, circleId, id, first),
  ])
  assert.deepEqual(
    results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    ["2090-02-28"]
  )
  await assert.rejects(service.complete(helper, circleId, id, first), CHANGED)
  const [open, done, ...rest] = await service.list(viewer, circleId)
  assert.equal(rest.length, 0)
  assert.deepEqual(
    [open.id, open.dueOn, open.repeatFrom, open.assigneeName],
    [id, "2090-02-28", first, "penjaga"]
  )
  assert.deepEqual(
    [done.status, done.dueOn, done.dueAt, done.repeat, done.createdBy],
    ["done", first, "09:00", null, owner.id]
  )
  // A new title does not turn the 31st into the 28th; a new date does.
  const same = { dueOn: "2090-02-28", repeat: "monthly", title: "Bil air" }
  const seen = { assigneeId: caregiver.id, dueOn: "2090-02-28" }
  await service.edit(owner, circleId, id, input(same), seen)
  assert.equal((await only()).repeatFrom, first)
  // An old form does not bring back the month already paid.
  await assert.rejects(
    service.edit(owner, circleId, id, input(same), {
      assigneeId: null,
      dueOn: first,
    }),
    CHANGED
  )
  // Pressed by mistake: that one alone comes back.
  await service.reopen(owner, circleId, done.id)
  const back = (await service.list(owner, circleId)).find(
    (task) => task.id === done.id
  )
  assert.deepEqual([back?.dueOn, back?.repeat], [first, null])
  assert.equal(await service.complete(owner, circleId, done.id, first), null)

  const once = { ...same, repeat: null }
  await service.edit(owner, circleId, id, input(once), {
    assigneeId: null,
    dueOn: "2090-02-28",
  })
  assert.equal(await service.complete(owner, circleId, id, "2090-02-28"), null)
})

test("dates, times and repeats must make sense together", async () => {
  const refuse = (change: object, expected: string) =>
    assert.rejects(service.add(owner, circleId, input(change)), code(expected))
  const dueOn = "2090-01-02"
  for (const repeat of ["daily", "", 1, undefined]) {
    await refuse({ dueOn, repeat }, "task.repeat.invalid")
  }
  for (const weekdays of [null, "", "0", "18", [1], 1]) {
    await refuse({ repeat: "weekly", weekdays }, "task.weekdays.invalid")
  }
  for (const dueAt of ["", "24:00", "8 pagi", 8, undefined]) {
    await refuse({ dueOn, dueAt }, "task.time.invalid")
  }
  await refuse({ repeat: "monthly" }, "task.date.required")
  await refuse({ dueAt: "08:00" }, "task.date.required")

  // From a Monday, the first Wednesday. Days are kept once and in order.
  await add(owner, { dueOn, repeat: "weekly", weekdays: "533" })
  const task = await only()
  assert.deepEqual([task.dueOn, task.weekdays], ["2090-01-04", "35"])

  const row = { circleId, title: "x", dueOn, repeatFrom: dueOn }
  for (const bad of [
    { ...row, repeat: "weekly" as const },
    { ...row, repeat: "weekly" as const, weekdays: "8" },
    { ...row, repeat: "monthly" as const, weekdays: "1" },
    { ...row, repeat: "monthly" as const, repeatFrom: null },
    { ...row, repeat: "monthly" as const, dueOn: null },
    { circleId, title: "x", dueAt: "08:00" },
  ]) {
    await assert.rejects(async () => db.insert(tasks).values(bad))
  }
})

test("sent again after a lost signal, it is still one task", async () => {
  const id = crypto.randomUUID()
  await service.add(owner, circleId, input(), id)
  await service.add(owner, circleId, input(), id)
  assert.deepEqual(
    (await service.list(owner, circleId)).map((task) => task.id),
    [id]
  )
  assert.equal((await history()).length, 1)
})

test("an old form does not undo what someone else changed", async () => {
  const id = await add(owner)
  const seen = input()
  await service.edit(caregiver, circleId, id, input({ title: "Baharu" }), seen)
  await assert.rejects(
    service.edit(helper, circleId, id, input({ personId: null }), seen),
    CHANGED
  )
  assert.equal((await only()).title, "Baharu")
})
