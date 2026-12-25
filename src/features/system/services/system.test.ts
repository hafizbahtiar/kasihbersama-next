import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  postcodes,
  vehicleBrands,
  vehicleModels,
  vehicleVariants,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CatalogRepository } from "../repositories/d1-catalog-repository.ts"
import { D1PostcodeRepository } from "../repositories/d1-postcode-repository.ts"
import { CatalogService } from "./catalog-service.ts"
import { PostcodeService } from "./postcode-service.ts"

let db: Database
let dispose: () => Promise<void>
let catalog: CatalogService
let places: PostcodeService

const person = (isSuperAdmin: boolean): AuthUser => ({
  id: "x",
  email: "x@example.com",
  displayName: "X",
  avatarId: null,
  isSuperAdmin,
})
const admin = person(true)
const anyone = person(false)
const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const KAJANG = { postcode: "43000", city: "Kajang", state: "Selangor" }

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.batch([
    db.delete(vehicleVariants),
    db.delete(vehicleModels),
    db.delete(vehicleBrands),
    db.delete(postcodes),
  ])
  catalog = new CatalogService(new D1CatalogRepository(db))
  places = new PostcodeService(new D1PostcodeRepository(db))
})

test("only a super admin sees the whole lists or changes them", async () => {
  await catalog.add(admin, "brand", "car", "Perodua")
  await places.add(admin, KAJANG)
  const [brand] = await catalog.listBrands(admin)
  const [place] = await places.list(admin)
  const attacks = [
    () => catalog.listBrands(anyone),
    () => catalog.open(anyone, "brand", brand.id),
    () => catalog.add(anyone, "brand", "car", "Palsu"),
    () => catalog.add(anyone, "model", brand.id, "Palsu"),
    () => catalog.rename(anyone, "brand", brand.id, "Palsu"),
    () => catalog.setActive(anyone, "brand", brand.id, false),
    () => places.list(anyone),
    () => places.add(anyone, { ...KAJANG, city: "Palsu" }),
    () => places.edit(anyone, place.id, { ...KAJANG, city: "Palsu" }),
    () => places.setActive(anyone, place.id, false),
  ]
  for (const attack of attacks) {
    await assert.rejects(attack, code("system.forbidden"))
  }
  assert.deepEqual(await catalog.listBrands(admin), [brand])
  assert.deepEqual(await places.list(admin), [place])
})

test("the form offers only what is switched on, at every level", async () => {
  await catalog.add(admin, "brand", "car", "Perodua")
  await catalog.add(admin, "brand", "motorcycle", "Perodua")
  const brand = (await catalog.listBrands(admin)).find(
    ({ type }) => type === "car"
  )!
  await catalog.add(admin, "model", brand.id, "Myvi")
  await catalog.add(admin, "model", brand.id, "Axia")
  const opened = await catalog.open(admin, "brand", brand.id)
  const [axia, myvi] = opened!.rows
  await catalog.add(admin, "variant", myvi.id, "1.5 AV")
  await catalog.setActive(admin, "model", axia.id, false)

  const choices = async () =>
    (await catalog.listChoices()).filter(({ type }) => type === "car")
  assert.deepEqual(await choices(), [
    {
      type: "car",
      name: "Perodua",
      models: [{ name: "Myvi", variants: ["1.5 AV"] }],
    },
  ])
  const [row] = (await catalog.listBrands(admin)).filter(
    ({ id }) => id === brand.id
  )
  assert.equal(row.children, 2)
  await catalog.setActive(admin, "brand", brand.id, false)
  assert.deepEqual(await choices(), [])
  await catalog.setActive(admin, "brand", brand.id, true)
  assert.equal((await choices()).length, 1)
})

test("no name is listed twice, and only sound values are kept", async () => {
  await catalog.add(admin, "brand", "car", "Perodua")
  await catalog.add(admin, "brand", "car", "Proton")
  const [perodua] = await catalog.listBrands(admin)
  const refused = [
    [() => catalog.add(admin, "brand", "car", " PERODUA "), "duplicate"],
    [() => catalog.rename(admin, "brand", perodua.id, "proton"), "duplicate"],
    [() => catalog.add(admin, "brand", "kapal", "X"), "choice.invalid"],
    [() => catalog.add(admin, "users", "car", "X"), "choice.invalid"],
    [() => catalog.add(admin, "model", "tiada", "X"), "not_found"],
    [() => catalog.rename(admin, "brand", null, "X"), "not_found"],
    [() => catalog.add(admin, "brand", "car", "\u200b"), "name.invalid"],
    [() => catalog.add(admin, "brand", "car", "x".repeat(41)), "name.invalid"],
    [
      () => catalog.setActive(admin, "brand", perodua.id, "false"),
      "choice.invalid",
    ],
  ] as const
  for (const [attack, expected] of refused) {
    await assert.rejects(attack, code(`system.${expected}`))
  }
  // Its own name in another spelling is not a duplicate.
  await catalog.rename(admin, "brand", perodua.id, "PERODUA")
  assert.equal((await catalog.listBrands(admin)).length, 2)

  // Two at once for the same name: one gets it, the other is told why not.
  const results = await Promise.allSettled(
    (await catalog.listBrands(admin)).map(({ id }) =>
      catalog.rename(admin, "brand", id, "Baharu")
    )
  )
  const [failed, ...others] = results.filter((it) => it.status === "rejected")
  assert.ok(failed && !others.length)
  assert.ok(code("system.duplicate")(failed.reason))
})

test("a postcode answers with its towns, unless switched off", async () => {
  await places.add(admin, KAJANG)
  await places.add(admin, { ...KAJANG, city: "Bangi" })
  await assert.rejects(
    places.add(admin, { ...KAJANG, city: "KAJANG" }),
    code("system.duplicate")
  )
  assert.deepEqual(
    (await places.findPlaces("43000")).map(({ city }) => city),
    ["Bangi", "Kajang"]
  )
  const [bangi, kajang] = await places.list(admin)
  await assert.rejects(
    places.edit(admin, bangi.id, KAJANG),
    code("system.duplicate")
  )
  // Two at once want the same name: one gets it, the other is told.
  const both = await Promise.allSettled(
    [bangi, kajang].map(({ id }) =>
      places.edit(admin, id, { ...KAJANG, city: "Semenyih" })
    )
  )
  const refused = both.filter((result) => result.status === "rejected")
  assert.equal(refused.length, 1)
  assert.ok(code("system.duplicate")(refused[0].reason))
  await places
    .edit(admin, bangi.id, { ...KAJANG, city: "Bangi" })
    .catch(() => {})
  await places.edit(admin, kajang.id, KAJANG)
  await places.edit(admin, bangi.id, { ...KAJANG, city: "Bangi" })
  for (const missing of ["tiada", null]) {
    await assert.rejects(
      places.edit(admin, missing, { ...KAJANG, city: "Semenyih" }),
      code("system.not_found")
    )
    await assert.rejects(
      places.setActive(admin, missing, false),
      code("system.not_found")
    )
  }
  await places.setActive(admin, kajang.id, false)
  assert.deepEqual(await places.findPlaces("43000"), [
    { city: "Bangi", state: "Selangor" },
  ])
  for (const nothing of ["4300", "43000' or 1=1", null, {}]) {
    assert.deepEqual(await places.findPlaces(nothing), [])
  }
  for (const change of [{ postcode: "abcde" }, { city: "" }, { state: "X" }]) {
    await assert.rejects(places.add(admin, { ...KAJANG, ...change }))
  }
})
