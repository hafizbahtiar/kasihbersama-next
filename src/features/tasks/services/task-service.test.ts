import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq, sql } from "drizzle-orm"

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
import { addDays } from "../../../shared/lib/days.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import { testJpeg } from "../../../shared/lib/test-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import { D1PersonRepository } from "../../persons/repositories/d1-person-repository.ts"
import { firstOn, isDueOn, nextDueOn } from "../lib/repeat.ts"
import { needsAttention, statusOf } from "../lib/status.ts"
import { D1TaskRepository } from "../repositories/d1-task-repository.ts"
import type { Repeat, Task } from "../types/task.ts"
import { memoryPhotos } from "./memory-photos.ts"
import type { ReceiptPhotos } from "./receipt-photos.ts"
import { asInput, NO_DETAILS } from "../lib/receipt-details.ts"
import { TaskService } from "./task-service.ts"

let db: Database
let dispose: () => Promise<void>
let circleRepository: D1CircleRepository
let service: TaskService
let photos: ReceiptPhotos
const files = new Map<string, ArrayBuffer>()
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
  isBill: false,
  amountSen: null,
  category: null,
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
  files.clear()
  photos = memoryPhotos(db, files)
  service = new TaskService({
    repository: new D1TaskRepository(db),
    photos,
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

const today = () => inMalaysia(new Date()).day
const bill = (change: object = {}) =>
  input({
    title: "Bil elektrik",
    isBill: true,
    category: "other_bill",
    amount: "1,180.50",
    dueOn: today(),
    repeat: "monthly",
    ...change,
  })
const pay = (id: string, dueOn: string, amount = "176.40", paidOn = today()) =>
  service.complete(owner, circleId, id, dueOn, { amount, paidOn })
const month = () => today().slice(0, 7)

test("a bill needs a date, and only sensible amounts", async () => {
  for (const wrong of [
    { dueOn: null, repeat: null },
    { amount: "180,50" },
    { amount: "-5" },
    { amount: "1e3" },
  ]) {
    await assert.rejects(service.add(owner, circleId, bill(wrong)))
  }
  const id = await add(owner, bill())
  assert.equal((await only()).amountSen, 118_050)
  for (const [amount, paidOn] of [
    ["", today()],
    ["0", today()],
    ["10", addDays(today(), 1)],
    ["10", "2026-02-31"],
    ["10", ""],
  ]) {
    await assert.rejects(pay(id, today(), amount, paidOn))
  }
  // An old page that does not know it is a bill.
  await assert.rejects(service.complete(owner, circleId, id, today()))
  assert.deepEqual(await service.listPayments(owner, circleId, month()), [])
})

test("paid by several at once, a bill is paid once and moves on", async () => {
  const id = await add(owner, bill())
  const results = await Promise.allSettled(
    [1, 2, 3].map(() => pay(id, today()))
  )
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1)
  const [payment, ...more] = await service.listPayments(
    viewer,
    circleId,
    month()
  )
  assert.deepEqual(more, [])
  assert.deepEqual(
    [payment.amountSen, payment.paidOn, payment.completedByName],
    [17_640, today(), "pemilik"]
  )
  // The next one keeps the guess.
  const next = await only()
  assert.ok(next.dueOn! > today())
  assert.deepEqual([next.amountSen, next.paidOn], [118_050, null])
  assert.match((await history()).at(-1)!, /RM 176\.40 dibayar pada/)

  // Other circles, months and people see nothing of it.
  assert.deepEqual(await service.listPayments(outsider, circleId, month()), [])
  assert.deepEqual(await service.listPayments(owner, circleId, "2020-01"), [])
})

const seenOf = (task: Task) => ({
  title: task.title,
  category: task.category,
  amountSen: task.amountSen,
  paidOn: task.paidOn,
  photoId: task.photoId,
  items: task.items,
  details: task.details,
})
const receipt = (change: object = {}) => ({
  title: "Kedai Pak Mat",
  category: "groceries",
  amount: "86.40",
  paidOn: today(),
  photo: null as Blob | null,
  ...change,
})
const jpeg = (size = 10) => testJpeg({ size })
const payments = () => service.listPayments(owner, circleId, month())

test("a payment can be corrected, by those who do tasks", async () => {
  const id = await add(owner, bill({ repeat: null }))
  await pay(id, today())
  const seen = seenOf((await payments())[0])
  const right = receipt({ title: "Lain", category: "water", amount: "167.40" })
  const edit = (user: AuthUser, form: unknown = seen) =>
    service.editPayment(user, circleId, id, form, right)
  await assert.rejects(edit(viewer), FORBIDDEN)
  await assert.rejects(edit(outsider), code("circle.not_found"))
  for (const bad of [null, { paidOn: 5 }, { ...seen, amountSen: 1 }]) {
    await assert.rejects(edit(caregiver, bad), CHANGED)
  }
  await edit(caregiver)
  // The form still shows the old amount.
  await assert.rejects(edit(helper), CHANGED)
  const [payment] = await payments()
  assert.deepEqual(
    [payment.title, payment.category, payment.amountSen],
    ["Bil elektrik", "water", 16_740]
  )
  assert.equal(payment.completedByName, "pemilik")

  await service.reopen(owner, circleId, id)
  assert.deepEqual(await payments(), [])
  assert.equal((await only()).paidOn, null)
})

test("a receipt counts as spent, and is never a task", async () => {
  const id = crypto.randomUUID()
  // Sent twice, as after a lost signal.
  await service.addReceipt(caregiver, circleId, receipt(), id)
  await service.addReceipt(caregiver, circleId, receipt(), id)
  await service.addReceipt(helper, circleId, receipt({ title: " " }))
  assert.deepEqual(await service.list(owner, circleId), [])
  const titles = (await payments()).map(({ title }) => title).sort()
  assert.deepEqual(titles, ["Barang dapur", "Kedai Pak Mat"])
  assert.equal(
    (await service.listPayments(viewer, circleId, month())).length,
    2
  )
  assert.deepEqual(await service.listPayments(outsider, circleId, month()), [])

  for (const wrong of [
    { amount: "0" },
    { amount: "" },
    { category: "rent" },
    { category: null },
    { paidOn: addDays(today(), 1) },
  ]) {
    await assert.rejects(service.addReceipt(owner, circleId, receipt(wrong)))
  }
  await assert.rejects(
    service.addReceipt(viewer, circleId, receipt()),
    FORBIDDEN
  )
  await assert.rejects(
    service.addReceipt(outsider, circleId, receipt()),
    code("circle.not_found")
  )
})

test("items are optional, checked, and never reach a bill", async () => {
  const id = crypto.randomUUID()
  const items = [
    { name: "Telur", quantity: "2", price: "14.50" },
    { name: "Ikan", quantity: "0.755", price: "" },
    { name: " ", quantity: "", price: "" },
  ]
  await service.addReceipt(owner, circleId, receipt({ items }), id)
  const [saved] = await payments()
  assert.deepEqual(saved.items, [
    { name: "Telur", quantity: 2, priceSen: 1450 },
    { name: "Ikan", quantity: 0.755, priceSen: null },
  ])
  for (const wrong of [
    { name: "", quantity: "2", price: "1" },
    { name: "Beras", quantity: "0", price: "1" },
    { name: "Beras", quantity: "dua", price: "1" },
    { name: "Beras", quantity: "1", price: "1,5" },
    { name: { toString: "x" }, quantity: "1", price: "1" },
    { name: "Beras", quantity: 2, price: "1" },
    { name: "Beras", quantity: "1", price: 5 },
    { name: "Beras", quantity: "1", price: "1", code: ["001"] },
  ]) {
    await assert.rejects(
      service.addReceipt(owner, circleId, receipt({ items: [wrong] }))
    )
  }
  // Refused before they are looked at one by one.
  await assert.rejects(
    service.addReceipt(
      owner,
      circleId,
      receipt({ items: Array.from({ length: 501 }, () => null) })
    ),
    code("receipt.items.too_many")
  )
  // A form that still shows the items there were before.
  const seen = seenOf(saved)
  await service.editPayment(owner, circleId, id, seen, receipt({ items: [] }))
  assert.equal((await payments())[0].items, null)
  await assert.rejects(
    service.editPayment(owner, circleId, id, seen, receipt({ items })),
    CHANGED
  )

  const details = {
    ...NO_DETAILS,
    number: "INV-1",
    taxes: [{ type: "02", rate: "8", amount: "5.28" }],
  }
  const plain = seenOf((await payments())[0])
  await service.editPayment(owner, circleId, id, plain, receipt({ details }))
  const [detailed] = await payments()
  assert.deepEqual(asInput(detailed.details), details)
  // A form that still shows none.
  await assert.rejects(
    service.editPayment(owner, circleId, id, plain, receipt()),
    CHANGED
  )

  const billId = await db
    .delete(tasks)
    .then(() => add(owner, bill({ repeat: null })))
  await pay(billId, today())
  const paid = seenOf((await payments())[0])
  await service.editPayment(
    owner,
    circleId,
    billId,
    paid,
    receipt({ items, details })
  )
  const [stillBill] = await payments()
  assert.deepEqual([stillBill.items, stillBill.details], [null, null])
})

test("a receipt is changed only by who added it, or who manages", async () => {
  await service.addReceipt(caregiver, circleId, receipt())
  const [{ id, ...task }] = await payments()
  const seen = seenOf({ id, ...task })
  const right = receipt({ amount: "90" })
  for (const user of [helper, viewer]) {
    await assert.rejects(
      service.editPayment(user, circleId, id, seen, right),
      FORBIDDEN
    )
    await assert.rejects(
      service.removePayment(user, circleId, id, seen),
      FORBIDDEN
    )
  }
  await service.editPayment(caregiver, circleId, id, seen, right)
  await assert.rejects(
    service.removePayment(owner, circleId, id, seen),
    CHANGED
  )
  await service.removePayment(
    owner,
    circleId,
    id,
    seenOf((await payments())[0])
  )
  assert.deepEqual(await payments(), [])
  const actions = (await db.select().from(circleEvents)).map(
    ({ action }) => action
  )
  for (const each of ["added", "updated", "removed"]) {
    assert.ok(actions.includes(`receipt_${each}` as (typeof actions)[number]))
  }
})

test("photos are seen by the circle only, and never left behind", async () => {
  for (const photo of [
    "text",
    new Blob(["<svg onload=alert(1)>"]),
    jpeg(2_600_000),
  ]) {
    await assert.rejects(
      service.addReceipt(owner, circleId, receipt({ photo })),
      code("receipt.photo.invalid")
    )
  }
  assert.equal(files.size, 0)

  const id = crypto.randomUUID()
  await service.addReceipt(owner, circleId, receipt({ photo: jpeg() }), id)
  // Saved already: the second upload has no payment, so it must go.
  await service.addReceipt(owner, circleId, receipt({ photo: jpeg() }), id)
  assert.equal(files.size, 1)
  const [first] = await payments()
  assert.ok(await photos.read(viewer, first.photoId!))
  assert.equal(await photos.read(outsider, first.photoId!), undefined)

  // Undefined keeps it, a new one replaces it.
  await service.editPayment(
    owner,
    circleId,
    id,
    seenOf(first),
    receipt({ photo: undefined })
  )
  assert.equal((await payments())[0].photoId, first.photoId)
  await service.editPayment(
    owner,
    circleId,
    id,
    seenOf(first),
    receipt({ photo: jpeg() })
  )
  const [second] = await payments()
  assert.deepEqual(
    [...files.keys()],
    [`receipts/circles/${circleId}/${second.photoId}.jpg`]
  )
  // An old form changes nothing, and leaves nothing.
  await assert.rejects(
    service.editPayment(
      owner,
      circleId,
      id,
      seenOf(first),
      receipt({ photo: jpeg() })
    ),
    CHANGED
  )
  assert.equal(files.size, 1)

  await service.removePayment(owner, circleId, id, seenOf(second))
  assert.equal(files.size, 0)
})

test("a paid bill keeps its photo; the next one has its type only", async () => {
  const id = await add(owner, bill({ category: "electricity" }))
  const paid = { amount: "10", paidOn: today(), photo: jpeg() }
  const results = await Promise.allSettled(
    [1, 2, 3].map(() => service.complete(owner, circleId, id, today(), paid))
  )
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1)
  assert.equal(files.size, 1)
  const [payment] = await payments()
  assert.equal(payment.category, "electricity")
  assert.ok(files.has(`receipts/circles/${circleId}/${payment.photoId}.jpg`))
  const next = await only()
  assert.deepEqual([next.category, next.photoId], ["electricity", null])
  await assert.rejects(
    service.reopen(owner, circleId, payment.id),
    code("task.photo.kept")
  )
})

test("a missed weekly bill is still owed; a missed school run is over", () => {
  const rule = {
    repeat: "weekly" as const,
    weekdays: "1",
    repeatFrom: "2026-12-07",
    dueOn: "2026-12-07",
  }
  assert.equal(nextDueOn(rule, "2026-12-25"), "2026-12-28")
  assert.equal(nextDueOn({ ...rule, isBill: true }, "2026-12-25"), "2026-12-14")
})

test("changes have a limit of their own, on every way to make one", async () => {
  const id = await add(owner)
  await db.insert(rateLimits).values({
    key: `task:change:${owner.id}`,
    count: 500,
    resetsAt: new Date(Date.now() + 60_000),
  })
  const [adding, ...changes] = attempts(owner, circleId, id)
  await refusedAll(
    [
      ...changes,
      service.editPayment(owner, circleId, id, null, null),
      service.removePayment(owner, circleId, id, null),
    ],
    code("rate_limit.exceeded")
  )
  await adding
  // Someone else's are not counted with them.
  await service.take(helper, circleId, id)
})

test("busy receipts do not push role changes out of the history", async () => {
  await db.insert(circleEvents).values(
    Array.from({ length: 9 }, () => ({
      circleId,
      action: "receipt_added" as const,
      subject: "x",
    }))
  )
  await db.run(sql`insert into circle_events (id, circle_id, action, subject, created_at)
    select lower(hex(randomblob(16))), circle_id, action, subject, ${Date.now() + 1000}
    from circle_events a, (select 1 from circle_events limit 9), (select 1 from circle_events limit 9)
    where action = 'receipt_added'`)
  const events = await circleRepository.listEvents(circleId)
  assert.ok(events.some(({ action }) => action === "created"))
  assert.ok(
    events.filter(({ action }) => action === "receipt_added").length === 200
  )
})

test("changed between the check and the change, nothing is written", async () => {
  await add(owner, { dueOn: "2030-01-05", repeat: "monthly" })
  const before = await only()
  const repository = new D1TaskRepository(db)
  const actor = ref(owner, "owner")
  for (const change of [
    { title: "Lain" },
    { dueAt: "08:00" },
    { personId: null },
    { repeat: "yearly" as const },
    { repeatFrom: "2030-01-31" },
  ]) {
    await db.update(tasks).set(change)
    assert.equal(
      await repository.update(
        actor,
        before,
        { title: "x" },
        "task_updated",
        "x"
      ),
      false
    )
    assert.equal(
      await repository.completeOnce(actor, before, "2030-02-05", "x", null),
      false
    )
    await db.update(tasks).set({
      title: before.title,
      dueAt: null,
      personId,
      repeat: "monthly",
      repeatFrom: before.repeatFrom,
    })
  }
  assert.equal(await repository.remove(actor, before), true)
})

test("an id someone else has is refused, and not called saved", async () => {
  const id = crypto.randomUUID()
  await service.add(owner, circleId, input(), id)
  await assert.rejects(service.add(helper, circleId, input(), id))
  assert.equal((await db.select().from(tasks)).length, 1)
})

test("the bell reads open tasks only", async () => {
  const id = await add(owner)
  assert.equal((await service.listOpen(viewer, circleId)).length, 1)
  assert.deepEqual(await service.listOpen(outsider, circleId), [])
  await service.complete(owner, circleId, id, null)
  assert.deepEqual(await service.listOpen(owner, circleId), [])
  assert.equal((await service.list(owner, circleId)).length, 1)
})

test("a picture is counted before it is opened", async () => {
  let opened = 0
  const broken = new Blob(["<svg>"])
  broken.arrayBuffer = async () => (opened++, new ArrayBuffer(5))
  const send = (photo: Blob) =>
    service.addReceipt(owner, circleId, receipt({ photo }))
  await assert.rejects(send(broken), code("receipt.photo.invalid"))
  await db
    .update(rateLimits)
    .set({ count: 100 })
    .where(eq(rateLimits.key, `receipt:photo:${owner.id}`))
  await assert.rejects(send(broken), code("rate_limit.exceeded"))
  assert.equal(opened, 1)
})
