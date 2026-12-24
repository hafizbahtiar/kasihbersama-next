import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  circleMembers,
  circles,
  profileShares,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import { D1ProfileRepository } from "../repositories/d1-profile-repository.ts"
import { ProfileService } from "./profile-service.ts"

let db: Database
let dispose: () => Promise<void>
let circleRepository: D1CircleRepository
let service: ProfileService
let owner: AuthUser
let member: AuthUser
let outsider: AuthUser
let circleId: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const FULL = {
  displayName: "Along",
  phone: "012-345 6789",
  birthDate: "1990-02-28",
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.delete(users)
  circleRepository = new D1CircleRepository(db)
  service = new ProfileService({
    repository: new D1ProfileRepository(db),
    circles: circleRepository,
  })
  owner = await addUser("pemilik")
  member = await addUser("ahli")
  outsider = await addUser("orang-luar")
  circleId = await circleRepository.create("Keluarga", owner.id)
  await db
    .insert(circleMembers)
    .values({ circleId, userId: member.id, role: "viewer" })
})

test("a circle sees only what was shared with it", async () => {
  const other = await circleRepository.create("Lain", member.id)
  await service.save(member, FULL)
  assert.deepEqual(await service.listShared(owner, circleId), {})

  await service.share(member, circleId, "phone", true)
  assert.deepEqual(await service.listShared(owner, circleId), {
    [member.id]: { phone: "0123456789", birthDate: null },
  })
  assert.deepEqual(await service.listShared(member, other), {})
  assert.deepEqual(
    (await service.listShares(member)).map((share) => [
      share.circleName,
      share.phone,
      share.birthDate,
    ]),
    [
      ["Keluarga", true, false],
      ["Lain", false, false],
    ]
  )
  // Outsiders and super admins see nothing.
  for (const user of [outsider, { ...outsider, isSuperAdmin: true }]) {
    assert.deepEqual(await service.listShared(user, circleId), {})
    await assert.rejects(
      service.share(user, circleId, "phone", true),
      code("circle.not_found")
    )
  }

  await service.share(member, circleId, "phone", false)
  const [hidden] = Object.values(await service.listShared(owner, circleId))
  assert.deepEqual(hidden, { phone: null, birthDate: null })
})

test("leaving ends the sharing, and coming back does not restore it", async () => {
  await service.save(member, FULL)
  await service.share(member, circleId, "birthDate", true)
  await circleRepository.leave({
    circleId,
    userId: member.id,
    role: "viewer",
    displayName: "",
  })
  assert.equal((await db.select().from(profileShares)).length, 0)
  await db
    .insert(circleMembers)
    .values({ circleId, userId: member.id, role: "viewer" })
  assert.deepEqual(await service.listShared(owner, circleId), {})
  assert.equal((await service.get(member)).birthDate, "1990-02-28")
})

test("only sound values are kept", async () => {
  await service.save(member, FULL)
  const refused = [
    [{ phone: "abc" }, "profile.phone.invalid"],
    [{ phone: "123" }, "profile.phone.invalid"],
    [{ birthDate: "2099-01-01" }, "profile.birth_date.invalid"],
    [{ birthDate: "1990-02-30" }, "profile.birth_date.invalid"],
    [{ birthDate: {} }, "profile.birth_date.invalid"],
    [{ displayName: "Admin" }, "auth.name.invalid"],
    [{ displayName: "" }, "auth.name.invalid"],
  ] as const
  for (const [change, expected] of refused) {
    await assert.rejects(
      service.save(member, { ...FULL, ...change }),
      code(expected)
    )
  }
  await assert.rejects(service.save(member, null))
  await assert.rejects(
    service.share(member, circleId, "email", true),
    code("profile.share.invalid")
  )
  await assert.rejects(
    service.share(member, circleId, "phone", "true"),
    code("profile.share.invalid")
  )
  assert.equal((await service.get(member)).phone, "0123456789")

  await service.save(member, { ...FULL, phone: "", birthDate: "" })
  const { phone, birthDate } = await service.get(member)
  assert.deepEqual([phone, birthDate], [null, null])
})

test("an address is whole or empty, and no circle sees it", async () => {
  const home = {
    line: " No. 5,  Jalan Mawar ",
    postcode: "43000",
    city: "Kajang",
    state: "Selangor",
  }
  await service.save(member, FULL)
  await service.saveAddress(member, home)
  const saved = await service.get(member)
  assert.deepEqual(saved.address, { ...home, line: "No. 5, Jalan Mawar" })
  assert.equal(saved.phone, "0123456789")
  // Saving the rest of the profile leaves it alone.
  await service.save(member, FULL)
  assert.equal((await service.get(member)).address?.city, "Kajang")

  await service.share(member, circleId, "phone", true)
  const shown = JSON.stringify(await service.listShared(owner, circleId))
  assert.ok(!shown.includes("Mawar") && !shown.includes("43000"))

  for (const change of [
    { line: "" },
    { postcode: "4300" },
    { city: "" },
    { state: "Atlantis" },
    { line: "x".repeat(201) },
  ]) {
    await assert.rejects(service.saveAddress(member, { ...home, ...change }))
  }
  await service.saveAddress(member, null)
  assert.equal((await service.get(member)).address, null)
})
