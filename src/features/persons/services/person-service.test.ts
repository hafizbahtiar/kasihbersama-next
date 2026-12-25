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
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import { D1PersonRepository } from "../repositories/d1-person-repository.ts"
import { PersonService } from "./person-service.ts"

let db: Database
let dispose: () => Promise<void>
let repository: D1PersonRepository
let service: PersonService
let owner: AuthUser
let admin: AuthUser
let caregiver: AuthUser
let viewer: AuthUser
let outsider: AuthUser
let circleId: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const CHANGED = code("circle.changed")

const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const addMember = (user: AuthUser, role: CircleRole) =>
  db.insert(circleMembers).values({ circleId, userId: user.id, role })
const history = async () =>
  (await db.select().from(circleEvents))
    .filter(({ action }) => action.startsWith("person_"))
    .map(({ action, subject }) => `${action}: ${subject}`)
const refusedAll = async (
  attempts: Promise<unknown>[],
  isExpected: (error: unknown) => boolean
) => {
  for (const result of await Promise.allSettled(attempts)) {
    assert.ok(result.status === "rejected" && isExpected(result.reason))
  }
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([db.delete(users), db.delete(rateLimits)])
  const circleRepository = new D1CircleRepository(db)
  repository = new D1PersonRepository(db)
  service = new PersonService({
    repository,
    circles: circleRepository,
    limiter: new RateLimiter(db),
  })
  owner = await addUser("pemilik")
  admin = await addUser("pentadbir")
  caregiver = await addUser("penjaga")
  viewer = await addUser("pemerhati")
  outsider = await addUser("orang-luar")
  circleId = (await circleRepository.create("Keluarga", owner.id, 9))!
  await addMember(admin, "admin")
  await addMember(caregiver, "caregiver")
  await addMember(viewer, "viewer")
})

test("managers add, change and remove; each step is recorded", async () => {
  await service.add(owner, circleId, "  Mak   Cik ", null)
  const [mak] = await service.list(viewer, circleId)
  assert.equal(mak.fullName, "Mak Cik")

  await service.update(admin, circleId, mak.id, "Mak Som", viewer.id)
  const [changed] = await service.list(caregiver, circleId)
  assert.equal(changed.fullName, "Mak Som")
  assert.equal(changed.linkedName, viewer.displayName)
  // Saving without a change leaves no trace.
  await service.update(admin, circleId, mak.id, "Mak Som", viewer.id)

  await service.remove(admin, circleId, mak.id)
  assert.deepEqual(await service.list(owner, circleId), [])
  assert.deepEqual((await history()).sort(), [
    "person_added: Mak Cik",
    "person_removed: Mak Som",
    "person_updated: Mak Cik kepada Mak Som, akaun pemerhati",
  ])
  // That account can be used again.
  await service.add(owner, circleId, "Mak", viewer.id)
})

test("everyone else changes nothing, and outsiders see nothing", async () => {
  await service.add(owner, circleId, "Mak", null)
  const [{ id }] = await service.list(owner, circleId)
  const attempts = (user: AuthUser) => [
    service.add(user, circleId, "Lain", null),
    service.update(user, circleId, id, "Lain", null),
    service.remove(user, circleId, id),
  ]
  await refusedAll(
    [caregiver, viewer].flatMap(attempts),
    code("circle.forbidden")
  )
  const chief = { ...outsider, isSuperAdmin: true }
  for (const user of [outsider, chief]) {
    await refusedAll(attempts(user), code("circle.not_found"))
    assert.deepEqual(await service.list(user, circleId), [])
  }
  assert.equal((await service.list(owner, circleId))[0].fullName, "Mak")
  assert.equal((await history()).length, 1)
})

test("a person cannot be reached through another circle", async () => {
  await service.add(owner, circleId, "Mak", null)
  const [{ id }] = await service.list(owner, circleId)
  const own = (await new D1CircleRepository(db).create("Lain", outsider.id, 9))!
  await refusedAll(
    [
      service.update(outsider, own, id, "Dicuri", null),
      service.remove(outsider, own, id),
      // Nor someone else's member linked.
      service.add(outsider, own, "Mak", viewer.id),
    ],
    CHANGED
  )
  const actor = {
    circleId: own,
    userId: outsider.id,
    role: "owner" as const,
    displayName: "",
  }
  const person = { fullName: "Dicuri", linkedUserId: null }
  assert.equal(await repository.update(actor, id, person, "x"), false)
  assert.equal(
    await repository.remove(actor, { id, linkedName: null, ...person }),
    false
  )
  assert.equal((await service.list(owner, circleId))[0].fullName, "Mak")
})

test("one account belongs to one person, even at the same moment", async () => {
  const results = await Promise.allSettled([
    service.add(owner, circleId, "Mak", viewer.id),
    service.add(admin, circleId, "Ayah", viewer.id),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  assert.equal((await service.list(owner, circleId)).length, 1)
  await assert.rejects(
    service.add(owner, circleId, "Abah", viewer.id),
    code("person.account.taken")
  )
  await assert.rejects(
    service.add(owner, circleId, "Abah", outsider.id),
    CHANGED
  )
})

test("a lost role or a deleted circle stops the change", async () => {
  const stale = {
    circleId,
    userId: admin.id,
    role: "admin" as const,
    displayName: "",
  }
  const mak = { fullName: "Mak", linkedUserId: null }
  await db
    .update(circleMembers)
    .set({ role: "viewer" })
    .where(eq(circleMembers.userId, admin.id))
  assert.equal(await repository.add(stale, mak), false)

  await service.add(owner, circleId, "Ayah", null)
  await db.update(circles).set({ deletedAt: new Date() })
  assert.deepEqual(await service.list(owner, circleId), [])
  assert.equal(
    await repository.add({ ...stale, userId: owner.id, role: "owner" }, mak),
    false
  )
  assert.equal((await db.select().from(persons)).length, 1)
})

test("names cannot be empty, hidden or too long", async () => {
  for (const name of ["", " ", "\u200b", "12", "x".repeat(161), null, {}]) {
    await assert.rejects(
      service.add(owner, circleId, name, null),
      code("person.name.invalid")
    )
  }
  for (const name of ["Raj a/l Kumar", "陳美玲", "Tok Wan (Kedah)"]) {
    await service.add(owner, circleId, name, null)
  }
  // Anything but null or a member is refused, never read as "no account".
  for (const account of ["", undefined, 0]) {
    await assert.rejects(service.add(owner, circleId, "Mak", account), CHANGED)
  }
})

test("sent again after a lost signal, it is still one person", async () => {
  const id = crypto.randomUUID()
  await service.add(owner, circleId, "Mak", viewer.id, id)
  await service.add(owner, circleId, "Mak", viewer.id, id)
  assert.equal((await service.list(owner, circleId)).length, 1)
})
