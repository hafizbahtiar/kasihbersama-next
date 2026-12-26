import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  businessCustomers,
  taxProfiles,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { SecretBox } from "../../../infrastructure/security/secret-box.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1TaxProfileRepository } from "../../profile/repositories/d1-tax-profile-repository.ts"
import { TaxProfileService } from "../../profile/services/tax-profile-service.ts"
import { D1SaleRepository } from "../../sales/repositories/d1-sale-repository.ts"
import { SaleService } from "../../sales/services/sale-service.ts"
import { whatsappLink } from "../lib/whatsapp.ts"
import { D1CustomerRepository } from "../repositories/d1-customer-repository.ts"
import { CustomerService } from "./customer-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: CustomerService
let sales: SaleService
let taxes: TaxProfileService
let owner: AuthUser
let other: AuthUser

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const addProfile = async (user: AuthUser, idType: "BRN" | "NRIC" = "BRN") => {
  const [{ id }] = await db
    .insert(taxProfiles)
    .values({ userId: user.id, idType, name: "Dapur Siti", sealed: "x" })
    .returning()
  return id
}
const AMINAH = {
  name: " Puan \n Aminah ",
  phone: "012-000 0001",
  line: " 12, Jalan  Contoh ",
  postcode: "43000",
  city: "Kajang",
  state: "Selangor",
  note: "",
}
const NOWHERE = { line: null, postcode: null, city: null, state: null }
const SALE = { amount: "90", soldOn: "2026-01-20", note: "" }
const add = async (user: AuthUser, businessId: string, input = AMINAH) => {
  const id = crypto.randomUUID()
  await service.add(user, businessId, input, id)
  return id
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(users)
  const limiter = new RateLimiter(db)
  taxes = new TaxProfileService({
    repository: new D1TaxProfileRepository(db),
    getSecretBox: () => new SecretBox(Buffer.alloc(32, 1)),
    limiter,
  })
  service = new CustomerService({
    repository: new D1CustomerRepository(db),
    limiter,
  })
  sales = new SaleService({
    repository: new D1SaleRepository(db),
    businesses: taxes,
    limiter,
  })
  owner = await addUser("pemilik")
  other = await addUser("orang-lain")
})

test("a customer is added once, with what they bought", async () => {
  const businessId = await addProfile(owner)
  const id = await add(owner, businessId)
  await service.add(owner, businessId, AMINAH, id)
  const kept = {
    id,
    name: "Puan Aminah",
    phone: "0120000001",
    line: "12, Jalan Contoh",
    postcode: "43000",
    city: "Kajang",
    state: "Selangor",
    note: null,
  }
  assert.deepEqual(await service.list(owner, businessId), [
    { ...kept, purchases: 0, spentSen: 0, lastSoldOn: null },
  ])
  for (const soldOn of ["2026-01-20", "2025-12-01"]) {
    await sales.add(owner, businessId, { ...SALE, soldOn, customerId: id })
  }
  await sales.add(owner, businessId, SALE)
  assert.deepEqual(await service.list(owner, businessId), [
    { ...kept, purchases: 2, spentSen: 18_000, lastSoldOn: "2026-01-20" },
  ])
  assert.deepEqual(
    (await service.listPurchases(owner, id)).map(({ soldOn }) => soldOn),
    ["2026-01-20", "2025-12-01"]
  )
})

test("removing a customer keeps their sales, without them", async () => {
  const businessId = await addProfile(owner)
  const id = await add(owner, businessId)
  await sales.add(owner, businessId, { ...SALE, customerId: id })
  await service.remove(owner, id)
  assert.deepEqual(await service.list(owner, businessId), [])
  const [sale] = await sales.list(owner, "2026-01")
  assert.deepEqual([sale.amountSen, sale.customerId], [9000, null])
})

test("nobody reaches someone else's customers", async () => {
  const mine = await addProfile(owner)
  const theirs = await addProfile(other)
  const person = await addProfile(owner, "NRIC")
  for (const businessId of [theirs, person, "none", null]) {
    await assert.rejects(
      service.add(owner, businessId, AMINAH),
      code("customer.not_added")
    )
  }
  const id = await add(owner, mine)
  await sales.add(owner, mine, { ...SALE, customerId: id })
  assert.deepEqual(await service.list(other, mine), [])
  assert.deepEqual(await service.listPurchases(other, id), [])
  await assert.rejects(
    service.edit(other, id, AMINAH),
    code("customer.not_found")
  )
  await assert.rejects(service.remove(other, id), code("customer.not_found"))
  await assert.rejects(service.add(other, theirs, AMINAH, id))
  const [sale] = await sales.list(owner, "2026-01")
  assert.equal(sale.customerId, id)
})

test("a sale takes only a customer of the same business", async () => {
  const first = await addProfile(owner)
  const second = await addProfile(owner)
  const theirs = await add(other, await addProfile(other))
  const elsewhere = await add(owner, second)
  const id = crypto.randomUUID()
  await sales.add(owner, first, SALE, id)
  for (const customerId of [theirs, elsewhere, "none", 7]) {
    const input = { ...SALE, customerId }
    await assert.rejects(
      sales.add(owner, first, input),
      code("sale.customer.not_found")
    )
    await assert.rejects(
      sales.edit(owner, id, input),
      code("sale.customer.not_found")
    )
  }
  const customerId = await add(owner, first)
  await sales.edit(owner, id, { ...SALE, customerId })
  const [sale] = await sales.list(owner, "2026-01")
  assert.equal(sale.customerName, "Puan Aminah")
})

test("a business with customers stays, and has room for so many", async () => {
  const businessId = await addProfile(owner)
  const id = await add(owner, businessId)
  await assert.rejects(
    taxes.remove(owner, businessId),
    code("tax_profile.in_use")
  )
  const repository = new D1CustomerRepository(db)
  const next = { name: "B", phone: null, note: null, ...NOWHERE }
  const addUpTo = (limit: number) =>
    repository.add(
      owner.id,
      businessId,
      { id: crypto.randomUUID(), ...next },
      limit
    )
  assert.equal(await addUpTo(1), false)
  assert.equal(await addUpTo(2), true)
  await service.remove(owner, id)
  assert.equal((await db.select().from(businessCustomers)).length, 1)
})

test("a name is needed, and a phone must be one", async () => {
  const businessId = await addProfile(owner)
  for (const wrong of [
    null,
    { ...AMINAH, name: " " },
    { ...AMINAH, name: "a".repeat(201) },
    { ...AMINAH, phone: "javascript:1" },
    { ...AMINAH, line: "a".repeat(201) },
    { ...AMINAH, note: "a".repeat(501) },
  ]) {
    await assert.rejects(service.add(owner, businessId, wrong))
  }
})

test("a number with +60 is the same number as with 0", async () => {
  const businessId = await addProfile(owner)
  await add(owner, businessId, { ...AMINAH, phone: "+60 12-000 0001" })
  assert.equal((await service.list(owner, businessId))[0].phone, "0120000001")
})

test("an address is whole, or not there at all", async () => {
  const businessId = await addProfile(owner)
  const id = await add(owner, businessId)
  for (const half of [
    { line: "" },
    { postcode: "" },
    { postcode: "4300" },
    { city: " " },
    { state: "" },
    { state: "Singapura" },
  ]) {
    await assert.rejects(service.edit(owner, id, { ...AMINAH, ...half }))
  }
  await assert.rejects(
    db.update(businessCustomers).set({ city: null }),
    "the database refuses half of one too"
  )
  await service.edit(owner, id, {
    ...AMINAH,
    line: " ",
    postcode: "",
    city: "",
  })
  const [{ line, postcode, city, state }] = await service.list(
    owner,
    businessId
  )
  assert.deepEqual({ line, postcode, city, state }, NOWHERE)
})

test("WhatsApp is offered for a mobile number", () => {
  assert.equal(whatsappLink("0120000001"), "https://wa.me/60120000001")
  assert.equal(whatsappLink("+60120000001"), "https://wa.me/60120000001")
  assert.equal(whatsappLink("+6580000001"), "https://wa.me/6580000001")
  assert.equal(whatsappLink("0300000003"), undefined)
})
