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
  shifts,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import { D1PersonRepository } from "../../persons/repositories/d1-person-repository.ts"
import { formatHours } from "../lib/week.ts"
import { D1ShiftRepository } from "../repositories/d1-shift-repository.ts"
import { ShiftService } from "./shift-service.ts"

let db: Database
let dispose: () => Promise<void>
let circleRepository: D1CircleRepository
let service: ShiftService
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
  title: "Masak",
  personId,
  weekdays: [1],
  startsAt: "08:00",
  endsAt: "18:00",
  assigneeId: null as string | null,
  ...change,
})
const list = () => service.list(owner, circleId)
const add = async (user: AuthUser, change: object = {}) => {
  await service.add(user, circleId, input(change))
  return (await list())[0].id
}
const history = async () =>
  (await db.select().from(circleEvents).orderBy(circleEvents.createdAt))
    .filter(({ action }) => action.startsWith("shift_"))
    .map(({ action, subject }) => `${action}: ${subject}`)
const ref = (user: AuthUser, role: CircleRole): MemberRef => ({
  circleId,
  userId: user.id,
  role,
  displayName: user.displayName,
})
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
  service.edit(user, circle, id, input({ weekdays: [2] }), null),
  service.take(user, circle, id),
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
  service = new ShiftService({
    repository: new D1ShiftRepository(db),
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

test("add several days, take, edit and remove; each step is recorded", async () => {
  await service.add(owner, circleId, input({ weekdays: [7, 1, 1] }))
  const [monday, sunday] = await service.list(viewer, circleId)
  assert.deepEqual([monday.weekday, sunday.weekday], [1, 7])
  assert.equal(monday.personName, "Mak")
  assert.equal((await list()).length, 2)

  await service.take(caregiver, circleId, monday.id)
  assert.deepEqual(
    (await list()).map(({ assigneeName }) => assigneeName),
    ["penjaga", null]
  )
  await service.edit(
    owner,
    circleId,
    monday.id,
    input({ weekdays: [3], endsAt: "07:30", assigneeId: helper.id }),
    caregiver.id
  )
  const [wednesday] = await list()
  assert.deepEqual(
    [wednesday.weekday, wednesday.endsAt, wednesday.assigneeName],
    [3, "07:30", "pembantu"]
  )
  // Nothing changed, nothing recorded.
  await service.edit(owner, circleId, sunday.id, input({ weekdays: [7] }), null)
  await service.remove(owner, circleId, sunday.id)
  assert.equal((await list()).length, 1)
  assert.deepEqual((await history()).sort(), [
    "shift_added: Masak, Isnin, Ahad, 8 pagi hingga 6 petang, untuk Mak",
    "shift_removed: Masak, Ahad, 8 pagi hingga 6 petang, untuk Mak",
    "shift_taken: Masak, Isnin, 8 pagi hingga 6 petang, untuk Mak",
    "shift_updated: Masak, Isnin, 8 pagi hingga 6 petang, untuk Mak, ke hari Rabu, 8 pagi hingga 7:30 pagi esoknya, dibuat oleh pembantu",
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
  assert.equal((await list())[0].assigneeId, null)
  assert.equal((await history()).length, 1)
})

test("caregivers remove only what they added", async () => {
  const id = await add(caregiver)
  await assert.rejects(service.remove(helper, circleId, id), FORBIDDEN)
  await service.remove(caregiver, circleId, id)
  await service.remove(owner, circleId, await add(caregiver))
  assert.deepEqual(await list(), [])
})

test("of two people taking a shift, one gets it", async () => {
  const id = await add(owner)
  const results = await Promise.allSettled([
    service.take(caregiver, circleId, id),
    service.take(helper, circleId, id),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  const [{ assigneeId }] = await list()
  // An old form does not take it from them.
  await assert.rejects(
    service.edit(owner, circleId, id, input(), null),
    CHANGED
  )
  await assert.rejects(service.take(owner, circleId, id), code("shift.taken"))
  assert.equal((await list())[0].assigneeId, assigneeId)
})

test("a shift cannot be for, or given to, someone from outside", async () => {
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
  const row = {
    circleId,
    title: "Masak",
    weekday: 1,
    startsAt: "08:00",
    endsAt: "18:00",
  }
  await assert.rejects(async () =>
    db.insert(shifts).values({ ...row, personId: theirs.id })
  )
  await assert.rejects(async () =>
    db.insert(shifts).values({ ...row, personId, assigneeId: outsider.id })
  )
})

test("whoever leaves or becomes a viewer gives their shifts back", async () => {
  await add(owner, { weekdays: [1], assigneeId: caregiver.id })
  await add(owner, { weekdays: [2], assigneeId: helper.id })
  await circleRepository.changeRole(
    ref(owner, "owner"),
    ref(caregiver, "caregiver"),
    "viewer"
  )
  assert.deepEqual(
    (await list()).map(({ assigneeName }) => assigneeName),
    [null, "pembantu"]
  )
  assert.equal(await circleRepository.leave(ref(helper, "caregiver")), true)
  assert.equal((await list())[1].assigneeId, null)
  // The account itself can still be deleted.
  await db.delete(users).where(eq(users.id, helper.id))
})

test("a role lost after the check stops the change", async () => {
  await add(owner)
  const repository = new D1ShiftRepository(db)
  const [shift] = await repository.list(circleId)
  const stale = ref(caregiver, "caregiver")
  await db
    .update(circleMembers)
    .set({ role: "viewer" })
    .where(eq(circleMembers.userId, caregiver.id))
  const change = { assigneeId: caregiver.id }
  assert.equal(await repository.add(stale, input(), "x"), false)
  assert.equal(
    await repository.update(stale, shift, change, "shift_taken", "x"),
    false
  )
  assert.equal(await repository.remove(stale, shift, "x"), false)
  assert.equal((await list()).length, 1)
  assert.equal((await history()).length, 1)
})

test("shifts of a removed person or a deleted circle are gone", async () => {
  const id = await add(owner)
  await db.update(persons).set({ deletedAt: new Date() })
  assert.deepEqual(await list(), [])
  await assert.rejects(service.take(owner, circleId, id), CHANGED)
  await assert.rejects(service.add(owner, circleId, input()), CHANGED)
  await db.update(persons).set({ deletedAt: null })
  await db.update(circles).set({ deletedAt: new Date() })
  assert.deepEqual(await list(), [])
  await assert.rejects(
    service.take(owner, circleId, id),
    code("circle.not_found")
  )
})

test("a shift is for the whole family unless someone is picked", async () => {
  const id = await add(owner, { title: " Kemas  rumah ", personId: null })
  const [shift] = await list()
  assert.deepEqual([shift.title, shift.personName], ["Kemas rumah", null])
  await service.take(caregiver, circleId, id)
  await service.edit(owner, circleId, id, input(), caregiver.id)
  assert.equal((await list())[0].personName, "Mak")
  // And back, which is not the same as leaving it as it was.
  await service.edit(owner, circleId, id, input({ personId: null }), null)
  assert.equal((await list())[0].personId, null)
  for (const title of ["", "\u200b", "x".repeat(101), null]) {
    await assert.rejects(
      service.add(owner, circleId, input({ title })),
      code("shift.title.invalid")
    )
  }
})

test("days and times are checked", async () => {
  const id = await add(owner)
  for (const weekdays of [[], [0], [8], [1.5], ["1"], "1", null, undefined]) {
    await assert.rejects(
      service.add(owner, circleId, input({ weekdays })),
      code("shift.day.invalid")
    )
  }
  await assert.rejects(
    service.edit(owner, circleId, id, input({ weekdays: [1, 2] }), null),
    code("shift.day.invalid")
  )
  for (const time of ["", "8:00", "24:00", "08:60", "08:00:00", 8, null]) {
    await assert.rejects(
      service.add(owner, circleId, input({ startsAt: time })),
      code("shift.time.invalid")
    )
    await assert.rejects(
      service.add(owner, circleId, input({ endsAt: time })),
      code("shift.time.invalid")
    )
  }
  await assert.rejects(service.add(owner, circleId, null))
  // The database refuses them too.
  const row = {
    circleId,
    title: "Masak",
    personId,
    startsAt: "08:00",
    endsAt: "18:00",
  }
  for (const wrong of [
    { weekday: 1, title: " " },
    { weekday: 0 },
    { weekday: 8 },
    { weekday: 1, startsAt: "25:00" },
    { weekday: 1, endsAt: "esok" },
  ]) {
    await assert.rejects(async () =>
      db.insert(shifts).values({ ...row, ...wrong })
    )
  }
})

test("hours read naturally, also past midnight", () => {
  const hours = (startsAt: string, endsAt: string) =>
    formatHours({ startsAt, endsAt })
  assert.equal(hours("08:00", "13:30"), "8 pagi hingga 1:30 tengah hari")
  assert.equal(
    hours("20:00", "00:00"),
    "8 malam hingga 12 tengah malam esoknya"
  )
  assert.equal(hours("12:00", "18:59"), "12 tengah hari hingga 6:59 petang")
  assert.equal(hours("08:00", "08:00"), "8 pagi hingga 8 pagi esoknya")
})
