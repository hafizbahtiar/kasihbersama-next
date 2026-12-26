import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  personalTasks,
  rateLimits,
  taxProfiles,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import { testJpeg } from "../../../shared/lib/test-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { Circle } from "../../circles/types/circle.ts"
import { sortMyTasks } from "../lib/my-tasks.ts"
import { spentOn, totalSen } from "../lib/payments.ts"
import { D1PersonalTaskRepository } from "../repositories/d1-personal-task-repository.ts"
import type { ListedTask } from "../types/task.ts"
import { memoryPhotos } from "./memory-photos.ts"
import type { ReceiptPhotos } from "./receipt-photos.ts"
import { PersonalTaskService } from "./personal-task-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: PersonalTaskService
let photos: ReceiptPhotos
const files = new Map<string, ArrayBuffer>()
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
    photos: (photos = memoryPhotos(db, files)),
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
  // Someone else's id is refused, and changes nothing.
  await assert.rejects(service.add(other, input({ title: "Curi" }), id))
  assert.deepEqual(
    (await service.list(owner)).map(({ title }) => title),
    ["Bayar cukai"]
  )
  assert.deepEqual(await service.list(other), [])
})

test("own payments are kept past 30 days, and only their owner's", async () => {
  const today = dayFromNow(0)
  await service.add(
    owner,
    input({
      dueOn: today,
      isBill: true,
      amount: "50",
      category: "water",
    })
  )
  const [bill] = await service.list(owner)
  await assert.rejects(service.complete(owner, bill.id, today))
  await service.complete(owner, bill.id, today, {
    amount: "48.90",
    paidOn: today,
  })
  await db
    .update(personalTasks)
    .set({
      completedAt: new Date(Date.now() - 400 * DAY),
      paidOn: "2025-01-31",
    })
    .where(eq(personalTasks.id, bill.id))
  await service.add(owner, input())
  const [task] = await service.list(owner)
  await service.complete(owner, task.id, null)

  const [payment] = await service.listPayments(owner, "2025-01")
  assert.equal(payment.amountSen, 4890)
  assert.deepEqual(await service.listPayments(other, "2025-01"), [])
  const seen = {
    title: payment.title,
    category: payment.category,
    amountSen: 4890,
    paidOn: "2025-01-31",
    photoId: null,
  }
  const right = { amount: "49", paidOn: "2025-02-01", category: "water" }
  await assert.rejects(
    service.editPayment(other, bill.id, seen, right),
    CHANGED
  )
  await service.editPayment(owner, bill.id, seen, right)
  assert.deepEqual(await service.listPayments(owner, "2025-01"), [])
  assert.equal((await service.listPayments(owner, "2025-02")).length, 1)
})

test("own receipts and their photos are only their owner's", async () => {
  const today = dayFromNow(0)
  const photo = testJpeg()
  const id = crypto.randomUUID()
  await service.addReceipt(
    owner,
    { amount: "12", category: "dining", paidOn: today, photo },
    id
  )
  assert.deepEqual(await service.list(owner), [])
  const month = today.slice(0, 7)
  const [payment] = await service.listPayments(owner, month)
  assert.equal(payment.title, "Makan luar")
  const stranger = { ...other, isSuperAdmin: true }
  assert.deepEqual(await service.listPayments(stranger, month), [])
  assert.ok(await photos.read(owner, payment.photoId!))
  assert.deepEqual(
    [...files.keys()],
    [`receipts/users/${owner.id}/${payment.photoId}.jpg`]
  )
  assert.equal(await photos.read(stranger, payment.photoId!), undefined)
  await assert.rejects(service.removePayment(stranger, id, payment), CHANGED)
  assert.equal(files.size, 1)
  await service.removePayment(owner, id, payment)
  assert.equal(files.size, 0)
})

test("changes to one's own have a limit too", async () => {
  await service.add(owner, input())
  const [{ id }] = await service.list(owner)
  await db.insert(rateLimits).values({
    key: `task:change:${owner.id}`,
    count: 500,
    resetsAt: new Date(Date.now() + 60_000),
  })
  for (const change of [
    () => service.edit(owner, id, input(), null),
    () => service.complete(owner, id, null),
    () => service.reopen(owner, id),
    () => service.editPayment(owner, id, null, null),
    () => service.removePayment(owner, id, null),
    () => service.remove(owner, id),
  ]) {
    await assert.rejects(change, /Had hari ini/)
  }
})

test("own ones: an old copy changes nothing, and the bell reads open ones", async () => {
  await service.add(owner, input())
  const [before] = await service.list(owner)
  const repository = new D1PersonalTaskRepository(db)
  await db.update(personalTasks).set({ title: "Lain" })
  assert.equal(await repository.update(owner.id, before, { title: "x" }), false)
  assert.equal((await service.listOpen(owner))[0].title, "Lain")
  await service.complete(owner, before.id, null)
  assert.deepEqual(await service.listOpen(owner), [])
})

const addBusiness = async (user: AuthUser, idType: "BRN" | "NRIC" = "BRN") => {
  const [{ id }] = await db
    .insert(taxProfiles)
    .values({ userId: user.id, idType, name: "Dapur Siti", sealed: "x" })
    .returning()
  return id
}

test("a business's money stays apart, also on the next bill", async () => {
  const today = dayFromNow(0)
  const month = today.slice(0, 7)
  const businessId = await addBusiness(owner)
  const receipt = { amount: "10", paidOn: today }
  await service.addReceipt(owner, { ...receipt, category: "dining" })
  await service.addReceipt(owner, { ...receipt, category: "stock", businessId })
  const bill = { isBill: true, dueOn: today, amount: "5", repeat: "monthly" }
  await service.add(
    owner,
    input({ ...bill, category: "utilities", businessId })
  )
  const [open] = await service.list(owner)
  await service.complete(owner, open.id, today, receipt)
  assert.equal((await service.listOpen(owner))[0].businessId, businessId)

  const payments = await service.listPayments(owner, month)
  assert.equal(totalSen(spentOn(payments)), 1000)
  assert.equal(totalSen(spentOn(payments, businessId)), 2000)
  assert.deepEqual(await service.listBusinessYears(owner), [
    { businessId, year: today.slice(0, 4) },
  ])
  assert.deepEqual(await service.listBusinessYears(other), [])

  // Marked by mistake: it moves, with a type that fits.
  const wrong = payments.find(({ category }) => category === "stock")!
  const { id, ...seen } = wrong
  const right = { ...receipt, category: "groceries", businessId: null }
  await assert.rejects(
    service.editPayment(owner, id, { ...seen, businessId: null }, right),
    CHANGED
  )
  await service.editPayment(owner, id, seen, right)
  assert.equal(
    totalSen(spentOn(await service.listPayments(owner, month))),
    2000
  )
})

test("only one's own business, with the types that go with it", async () => {
  const paidOn = dayFromNow(0)
  const mine = await addBusiness(owner)
  const theirs = await addBusiness(other)
  const person = await addBusiness(owner, "NRIC")
  for (const [businessId, category] of [
    [theirs, "stock"],
    [person, "stock"],
    ["none", "stock"],
    [7, "stock"],
    [mine, "groceries"],
    [null, "stock"],
  ]) {
    const raw = { amount: "10", paidOn, category, businessId }
    await assert.rejects(service.addReceipt(owner, raw))
    const bill = { isBill: true, dueOn: paidOn, amount: "", category }
    await assert.rejects(service.add(owner, input({ ...bill, businessId })))
  }
  assert.deepEqual(await db.select().from(personalTasks), [])
  // The database refuses it too, whatever the service allows.
  const row = {
    ownerId: owner.id,
    title: "Curi",
    isBill: true,
    dueOn: paidOn,
    category: "stock" as const,
  }
  await assert.rejects(
    db.insert(personalTasks).values({ ...row, businessId: theirs })
  )
  await assert.rejects(db.insert(personalTasks).values(row))
})
