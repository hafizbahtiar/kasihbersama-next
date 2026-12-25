import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circleMembers,
  circles,
  rateLimits,
  users,
  vehicleBrands,
  vehicles,
  vehicleServices,
  vehicleShares,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import { vehicleStatus } from "../lib/status.ts"
import { D1CatalogRepository } from "../../system/repositories/d1-catalog-repository.ts"
import { D1VehicleRepository } from "../repositories/d1-vehicle-repository.ts"
import { VehicleService } from "./vehicle-service.ts"

let db: Database
let dispose: () => Promise<void>
let circleRepository: D1CircleRepository
let service: VehicleService
let owner: AuthUser
let member: AuthUser
let outsider: AuthUser
let circleId: string
let myvi: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const NOT_FOUND = code("vehicle.not_found")

const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const car = (change: object = {}) => ({
  name: "Myvi mak",
  plate: "wxy 1234",
  roadTaxOn: "",
  insuranceOn: "",
  kind: "car",
  brand: "Perodua",
  model: "Myvi",
  variant: "",
  year: "2019",
  color: "Putih",
  fuel: "petrol",
  transmission: "",
  engineCc: "1329",
  chassisNumber: "pm2 m602g 001",
  engineNumber: "",
  ...change,
})
const work = (change: object = {}) => ({
  kind: "routine",
  servicedOn: "2026-03-01",
  mileage: "40000",
  workshop: "Bengkel Ali",
  cost: "180.50",
  note: "",
  nextOn: "2026-09-01",
  nextMileage: "",
  ...change,
})

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([db.delete(users), db.delete(rateLimits)])
  circleRepository = new D1CircleRepository(db)
  service = new VehicleService({
    repository: new D1VehicleRepository(db),
    circles: circleRepository,
    catalog: new D1CatalogRepository(db),
    limiter: new RateLimiter(db),
  })
  owner = await addUser("pemilik")
  member = await addUser("ahli")
  outsider = await addUser("orang-luar")
  circleId = (await circleRepository.create("Keluarga", member.id, 9))!
  await db
    .insert(circleMembers)
    .values({ circleId, userId: owner.id, role: "viewer" })
  myvi = await service.add(owner, car())
})

test("the latest service is the last by date, for the right vehicle", async () => {
  const axia = await service.add(
    owner,
    car({ name: "Axia", plate: "axi 1", chassisNumber: "" })
  )
  await service.addService(owner, myvi, work())
  await service.addService(
    owner,
    myvi,
    work({ servicedOn: "2025-01-01", nextOn: "" })
  )
  const [first, second] = await service.listOwn(owner)
  assert.deepEqual(
    [first.plate, first.lastServiceOn, first.nextServiceOn],
    ["WXY 1234", "2026-03-01", "2026-09-01"]
  )
  assert.deepEqual([second.id, second.lastServiceOn], [axia, null])
  const opened = await service.open(owner, myvi)
  assert.equal(opened?.services?.length, 2)
  assert.equal(opened?.services?.[0].costSen, 18050)
})

test("other work does not hide the routine service still due", async () => {
  await service.addService(owner, myvi, work())
  const tyres = { kind: "tyres", servicedOn: "2026-05-01", nextOn: "" }
  await service.addService(owner, myvi, work(tyres))
  const [vehicle] = await service.listOwn(owner)
  assert.deepEqual(
    [vehicle.lastServiceOn, vehicle.nextServiceOn],
    ["2026-03-01", "2026-09-01"]
  )
})

test("only the owner sees the chassis number", async () => {
  await service.share(owner, myvi, circleId, "services")
  const own = (await service.open(owner, myvi))?.vehicle
  assert.deepEqual(
    [own?.chassisNumber, own?.year, own?.transmission],
    ["PM2M602G001", 2019, null]
  )
  const [listed] = await service.listShared(member, circleId)
  const opened = (await service.open(member, myvi))?.vehicle
  for (const vehicle of [listed, opened]) {
    assert.deepEqual([vehicle?.chassisNumber, vehicle?.color], [null, "Putih"])
  }
})

test("a circle sees nothing, then the details, then the history", async () => {
  await service.addService(owner, myvi, work())
  assert.deepEqual(await service.listShared(member, circleId), [])
  assert.equal(await service.open(member, myvi), undefined)

  await service.share(owner, myvi, circleId, "info")
  const [info] = await service.listShared(member, circleId)
  assert.deepEqual(
    [info.name, info.ownerName, info.lastServiceOn, info.nextServiceOn],
    ["Myvi mak", "pemilik", null, null]
  )
  const seen = await service.open(member, myvi)
  assert.deepEqual(
    [seen?.isOwner, seen?.services, seen?.vehicle.lastServiceOn],
    [false, null, null]
  )

  await service.share(owner, myvi, circleId, "services")
  const [full] = await service.listShared(member, circleId)
  assert.equal(full.lastServiceOn, "2026-03-01")
  assert.equal((await service.open(member, myvi))?.services?.length, 1)

  // Another circle of the same people sees nothing.
  const other = (await circleRepository.create("Lain", member.id, 9))!
  assert.deepEqual(await service.listShared(member, other), [])

  await service.share(owner, myvi, circleId, null)
  assert.deepEqual(await service.listShared(member, circleId), [])
  assert.equal(await service.open(member, myvi), undefined)
})

test("nobody but the owner changes it, shared or not", async () => {
  await service.addService(owner, myvi, work())
  const [{ id: serviceId }] = await db.select().from(vehicleServices)
  await service.share(owner, myvi, circleId, "services")
  const chief = { ...outsider, isSuperAdmin: true }
  for (const user of [member, outsider, chief]) {
    const attempts = [
      service.edit(user, myvi, car({ name: "Dicuri" })),
      service.remove(user, myvi),
      service.listShares(user, myvi),
      service.share(user, myvi, circleId, null),
      service.addService(user, myvi, work()),
      service.editService(user, myvi, serviceId, work()),
      service.removeService(user, myvi, serviceId),
    ]
    for (const result of await Promise.allSettled(attempts)) {
      assert.ok(result.status === "rejected" && NOT_FOUND(result.reason))
    }
  }
  assert.deepEqual(await service.listShared(chief, circleId), [])
  assert.equal(await service.open(chief, myvi), undefined)

  // Nor through a vehicle of their own.
  const own = await service.add(member, car({ name: "Saga", plate: "sag 1" }))
  await assert.rejects(
    service.editService(member, own, serviceId, work()),
    NOT_FOUND
  )
  await assert.rejects(service.removeService(member, own, serviceId), NOT_FOUND)
  // And nobody shares into a circle they are not in.
  const foreign = (await circleRepository.create("Lain", outsider.id, 9))!
  await assert.rejects(
    service.share(owner, myvi, foreign, "info"),
    code("circle.not_found")
  )
  await assert.rejects(async () =>
    db.insert(vehicleShares).values({
      circleId: foreign,
      vehicleId: myvi,
      ownerId: outsider.id,
      level: "info",
    })
  )
  assert.equal((await service.open(owner, myvi))?.vehicle.name, "Myvi mak")
})

test("sharing ends when the owner leaves or the circle is deleted", async () => {
  await service.share(owner, myvi, circleId, "services")
  const role = "viewer"
  const ref = { circleId, userId: owner.id, role, displayName: "" } as const
  await circleRepository.leave(ref)
  assert.equal(await service.open(member, myvi), undefined)
  await db.insert(circleMembers).values({ circleId, userId: owner.id, role })
  assert.deepEqual(await service.listShared(member, circleId), [])

  await service.share(owner, myvi, circleId, "info")
  await db.update(circles).set({ deletedAt: new Date() })
  assert.equal(await service.open(member, myvi), undefined)
  assert.equal((await service.listOwn(owner)).length, 1)

  await service.remove(owner, myvi)
  assert.equal((await db.select().from(vehicleShares)).length, 0)
})

test("brand, model and plate are kept in one spelling", async () => {
  const catalog = new D1CatalogRepository(db)
  await catalog.add("brand", "car", "Proton")
  const [proton] = await catalog.list("brand")
  await catalog.add("model", proton.id, "Saga")
  const typed = { brand: "PROTON", model: "saga", variant: "Buatan sendiri" }
  const id = await service.add(
    owner,
    car({ plate: "wa1234b", chassisNumber: "", ...typed })
  )
  const names = async () => {
    const saved = (await service.open(owner, id))?.vehicle
    return [saved?.plate, saved?.brand, saved?.model, saved?.variant]
  }
  assert.deepEqual(await names(), [
    "WA 1234 B",
    "Proton",
    "Saga",
    "Buatan sendiri",
  ])

  // A better name reaches it. Switching it off, or saving again after that,
  // leaves it alone.
  await catalog.rename("brand", proton.id, "PROTON Berhad")
  await catalog.setActive("brand", proton.id, false)
  assert.equal((await names())[1], "PROTON Berhad")
  await service.edit(
    owner,
    id,
    car({
      plate: "wa1234b",
      chassisNumber: "",
      ...typed,
      brand: "proton berhad",
    })
  )
  const [row] = await db.select().from(vehicles).where(eq(vehicles.id, id))
  assert.deepEqual([row.brandId, row.brand], [proton.id, null])

  // The same name for a motorcycle is another brand, so it stays as typed.
  await service.edit(
    owner,
    id,
    car({ plate: "wa1234b", chassisNumber: "", ...typed, kind: "motorcycle" })
  )
  assert.equal((await names())[1], "PROTON")
  // Nothing in use can be deleted by mistake.
  await service.edit(
    owner,
    id,
    car({
      plate: "wa1234b",
      chassisNumber: "",
      brand: "PROTON Berhad",
      model: "",
    })
  )
  await assert.rejects(async () => db.delete(vehicleBrands))
})

test("only sound values are kept", async () => {
  const refused = [
    { name: "" },
    { name: "x".repeat(81) },
    { plate: "" },
    { plate: "W<script>" },
    { roadTaxOn: "2026-02-30" },
    { insuranceOn: null },
    { kind: "" },
    { kind: "kapal" },
    { fuel: "arang" },
    { transmission: null },
    { year: "1899" },
    { year: "2999" },
    { engineCc: "-1" },
    { chassisNumber: "<b>" },
    { color: "x".repeat(31) },
  ]
  for (const change of refused) {
    await assert.rejects(service.add(owner, car(change)))
  }
  const badServices = [
    { kind: "cuci" },
    { servicedOn: "" },
    { servicedOn: "2099-01-01" },
    { nextOn: "2026-03-01" },
    { mileage: "-5" },
    { mileage: "1e9" },
    { cost: "12.345" },
    { cost: "-1" },
    { note: "x".repeat(501) },
  ]
  for (const change of badServices) {
    await assert.rejects(service.addService(owner, myvi, work(change)))
  }
  await assert.rejects(service.add(owner, null))
  await assert.rejects(
    service.share(owner, myvi, circleId, "all"),
    code("vehicle.share.invalid")
  )
  assert.equal((await service.open(owner, myvi))?.services?.length, 0)
  assert.equal((await service.listOwn(owner)).length, 1)
})

test("the status follows the most urgent date", () => {
  const now = new Date("2026-06-15T04:00:00Z")
  const status = (
    roadTaxOn: string | null,
    insuranceOn: string | null,
    nextServiceOn: string | null = null
  ) => vehicleStatus({ roadTaxOn, insuranceOn, nextServiceOn }, now)
  assert.equal(status(null, null), "unknown")
  assert.equal(status("2026-06-14", "2027-01-01"), "expired")
  // Still valid on its last day.
  assert.equal(status("2026-06-15", null), "soon")
  assert.equal(status("2026-07-15", null), "soon")
  assert.equal(status("2026-07-16", "2027-01-01"), "ok")
  // An overdue service is no expired paper.
  assert.equal(status("2027-01-01", null, "2026-01-01"), "soon")
})

test("one vehicle is written down once, and shared from there", async () => {
  const DUPLICATE = code("vehicle.duplicate")
  await assert.rejects(
    service.add(owner, car({ chassisNumber: "" })),
    DUPLICATE
  )
  await assert.rejects(service.add(owner, car({ plate: "ABC 1" })), DUPLICATE)
  const saga = await service.add(
    owner,
    car({ plate: "ABC 1", chassisNumber: "" })
  )
  await assert.rejects(service.edit(owner, saga, car()), DUPLICATE)
  // Its own numbers are no duplicate.
  await service.edit(owner, myvi, car({ color: "Merah" }))

  // Named only to someone who sees it already.
  await service.share(owner, myvi, circleId, "info")
  await assert.rejects(service.add(member, car()), DUPLICATE)
  await service.add(outsider, car())
  await service.share(owner, myvi, circleId, null)
  await service.add(member, car())
})

test("a brand switched off stays on its vehicles, and takes no new ones", async () => {
  const [brand] = await db
    .insert(vehicleBrands)
    .values({ type: "car", name: "Lama" })
    .returning()
  const brandOf = async (id: string) =>
    (await db.select().from(vehicles).where(eq(vehicles.id, id)))[0].brandId
  const lama = { brand: "Lama", chassisNumber: "" }
  const old = await service.add(owner, car({ ...lama, plate: "OLD 1" }))
  await db
    .update(vehicleBrands)
    .set({ isActive: false })
    .where(eq(vehicleBrands.id, brand.id))
  const later = await service.add(owner, car({ ...lama, plate: "NEW 1" }))
  assert.equal(await brandOf(later), null)
  await service.edit(
    owner,
    old,
    car({ ...lama, plate: "OLD 1", color: "Merah" })
  )
  assert.equal(await brandOf(old), brand.id)
  const names = (await service.listOwn(owner)).map((vehicle) => vehicle.brand)
  assert.deepEqual(names.slice(1), ["Lama", "Lama"])
})

test("only whoever wrote the numbers down first is told of a clash", async () => {
  const clash = async (user: AuthUser, id: string) =>
    (await service.open(user, id))?.hasConflict
  const soon = () => new Promise((resolve) => setTimeout(resolve, 5))
  const other = async (change: object) => {
    await soon()
    const id = await service.add(outsider, car(change))
    const told = [await clash(owner, myvi), await clash(outsider, id)]
    await service.remove(outsider, id)
    return told
  }
  // The same vehicle, or not enough to tell.
  assert.deepEqual(await other({}), [false, false])
  assert.deepEqual(await other({ chassisNumber: "" }), [false, false])
  assert.deepEqual(await other({ brand: "" }), [false, false])
  // A copied plate, a copied chassis number, and both on another brand.
  assert.deepEqual(await other({ chassisNumber: "XX999" }), [true, false])
  assert.deepEqual(await other({ plate: "ABC 1" }), [true, false])
  assert.deepEqual(await other({ brand: "Honda" }), [true, false])
  assert.deepEqual(await other({ model: "Lain" }), [true, false])
  assert.deepEqual(await other({ model: "" }), [false, false])

  // Putting the number on an older record does not make it the first.
  const old = await service.add(
    outsider,
    car({ plate: "OLD 1", chassisNumber: "" })
  )
  await db
    .update(vehicles)
    .set({ numbersAt: new Date(0) })
    .where(eq(vehicles.id, old))
  await service.edit(outsider, old, car({ chassisNumber: "XX999" }))
  assert.deepEqual(
    [await clash(owner, myvi), await clash(outsider, old)],
    [true, false]
  )
  // Any other edit keeps the first one first, and a circle is not told.
  await service.edit(owner, myvi, car({ color: "Merah" }))
  assert.equal(await clash(owner, myvi), true)
  await service.share(owner, myvi, circleId, "services")
  assert.equal(await clash(member, myvi), false)
})

test("sent again after a lost signal, each is still one", async () => {
  const [id, serviceId] = [crypto.randomUUID(), crypto.randomUUID()]
  const saga = car({ name: "Saga", plate: "SAG 1", chassisNumber: "PL1 9" })
  assert.equal(await service.add(owner, saga, id), id)
  assert.equal(await service.add(owner, saga, id), id)
  assert.equal((await service.listOwn(owner)).length, 2)
  await service.addService(owner, id, work(), serviceId)
  await service.addService(owner, id, work(), serviceId)
  assert.equal((await service.open(owner, id))?.services?.length, 1)
})

test("numbers may be typed with thousands commas", async () => {
  await service.addService(
    owner,
    myvi,
    work({ cost: "1,250.50", mileage: "85,000", nextMileage: "1,090,000" })
  )
  const [record] = (await service.open(owner, myvi))!.services!
  assert.deepEqual(
    [record.costSen, record.mileageKm, record.nextMileageKm],
    [125050, 85000, 1090000]
  )
  // A decimal comma would be read as a hundred times more.
  for (const cost of ["180,50", "1,25", ",500", "1,2500"]) {
    await assert.rejects(service.addService(owner, myvi, work({ cost })))
  }
})
