import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  addresses,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1AddressRepository } from "../repositories/d1-address-repository.ts"
import { planOf } from "../../plans/lib/plan.ts"
import { AddressService } from "./address-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: AddressService
let owner: AuthUser
let stranger: AuthUser

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const HOME = {
  label: "Rumah",
  line: "No. 5, Jalan Mawar",
  postcode: "43000",
  city: "Kajang",
  state: "Selangor",
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(users)
  service = new AddressService(new D1AddressRepository(db))
  owner = await addUser("pemilik")
  stranger = { ...(await addUser("orang-luar")), isSuperAdmin: true }
})

test("one person keeps several, and changes each by itself", async () => {
  await service.add(owner, { ...HOME, line: " No. 5,  Jalan Mawar " })
  await service.add(owner, { ...HOME, label: "Pejabat", line: "Aras 3" })
  const [home, office] = await service.list(owner)
  assert.deepEqual(home, { id: home.id, ...HOME })

  await service.edit(owner, office.id, { ...HOME, label: "Pejabat baharu" })
  await service.remove(owner, home.id)
  assert.deepEqual(await service.list(owner), [
    { ...HOME, id: office.id, label: "Pejabat baharu" },
  ])
})

test("nobody reaches someone else's, not even a super admin", async () => {
  await service.add(owner, HOME)
  const [home] = await service.list(owner)
  assert.deepEqual(await service.list(stranger), [])
  await assert.rejects(
    service.edit(stranger, home.id, { ...HOME, line: "Dicuri" }),
    code("address.not_found")
  )
  await assert.rejects(
    service.remove(stranger, home.id),
    code("address.not_found")
  )
  assert.deepEqual(await service.list(owner), [home])
  // They go with the account.
  await db.delete(users)
  assert.equal((await db.select().from(addresses)).length, 0)
})

test("adding many at once cannot pass the limit", async () => {
  const tries = await Promise.allSettled(
    Array.from({ length: planOf(owner).addresses + 3 }, () =>
      service.add(owner, HOME)
    )
  )
  const refused = tries.filter(({ status }) => status === "rejected")
  assert.equal(refused.length, 3)
  assert.equal((await service.list(owner)).length, planOf(owner).addresses)
  await assert.rejects(service.add(owner, HOME), code("address.limit"))
  await service.add(stranger, HOME)
})

test("only whole, sound addresses are kept", async () => {
  for (const change of [
    { label: "" },
    { label: "x".repeat(41) },
    { line: "\u200b" },
    { line: "x".repeat(201) },
    { postcode: "4300" },
    { city: "" },
    { state: "Atlantis" },
  ]) {
    await assert.rejects(service.add(owner, { ...HOME, ...change }))
  }
  await assert.rejects(service.add(owner, null))
  assert.deepEqual(await service.list(owner), [])
})

test("sent again after a lost signal, it is still one, also the last allowed", async () => {
  const { addresses } = planOf(owner)
  const id = crypto.randomUUID()
  await service.add(owner, HOME, id)
  await service.add(owner, HOME, id)
  assert.equal((await service.list(owner)).length, 1)
  for (let count = 1; count < addresses; count++) {
    await service.add(owner, HOME)
  }
  await service.add(owner, HOME, id)
  assert.equal((await service.list(owner)).length, addresses)
})
