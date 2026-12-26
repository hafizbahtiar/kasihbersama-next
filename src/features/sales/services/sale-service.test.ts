import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  businessSales,
  taxProfiles,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { SecretBox } from "../../../infrastructure/security/secret-box.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1TaxProfileRepository } from "../../profile/repositories/d1-tax-profile-repository.ts"
import { TaxProfileService } from "../../profile/services/tax-profile-service.ts"
import { resultOf, soldSen } from "../lib/profit.ts"
import { D1SaleRepository } from "../repositories/d1-sale-repository.ts"
import { SaleService } from "./sale-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: SaleService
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
const SALE = { amount: "640", soldOn: "2026-01-20", note: "" }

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
  service = new SaleService({
    repository: new D1SaleRepository(db),
    businesses: taxes,
    limiter,
  })
  owner = await addUser("pemilik")
  other = await addUser("orang-lain")
})

test("a sale is added once, corrected and removed", async () => {
  const businessId = await addProfile(owner)
  const id = crypto.randomUUID()
  await service.add(owner, businessId, SALE, id)
  await service.add(owner, businessId, SALE, id)
  assert.deepEqual(await service.list(owner, "2026-01"), [
    {
      id,
      businessId,
      soldOn: "2026-01-20",
      amountSen: 64_000,
      note: null,
      customerId: null,
      customerName: null,
    },
  ])
  assert.deepEqual(await service.listYears(owner), [
    { businessId, year: "2026" },
  ])
  await service.edit(owner, id, {
    amount: "41.50",
    soldOn: "2025-12-31",
    note: " Hujung \n minggu ",
  })
  assert.deepEqual(await service.list(owner, "2026-01"), [])
  const [sale] = await service.list(owner, "2025-12")
  assert.deepEqual([sale.amountSen, sale.note], [4150, "Hujung minggu"])
  await service.remove(owner, id)
  assert.deepEqual(await db.select().from(businessSales), [])
})

test("nobody reaches someone else's sales or business", async () => {
  const mine = await addProfile(owner)
  const theirs = await addProfile(other)
  const person = await addProfile(owner, "NRIC")
  for (const businessId of [theirs, person, "none", null, 7]) {
    await assert.rejects(
      service.add(owner, businessId, SALE),
      code("sale.business.not_found")
    )
  }
  // The database refuses it too, whatever the service allows.
  await assert.rejects(
    db.insert(businessSales).values({
      ownerId: owner.id,
      businessId: theirs,
      soldOn: "2026-01-20",
      amountSen: 1,
    })
  )
  const id = crypto.randomUUID()
  await service.add(owner, mine, SALE, id)
  assert.deepEqual(await service.list(other, "2026-01"), [])
  for (const work of [
    () => service.edit(other, id, SALE),
    () => service.remove(other, id),
    () => service.remove(owner, null),
  ]) {
    await assert.rejects(work, code("sale.not_found"))
  }
  await assert.rejects(service.add(other, theirs, SALE, id))
  assert.equal((await service.list(owner, "2026-01")).length, 1)
})

test("only a real amount and a day until today", async () => {
  const businessId = await addProfile(owner)
  const tomorrow = inMalaysia(new Date(Date.now() + 86_400_000)).day
  for (const wrong of [
    null,
    { ...SALE, amount: "" },
    { ...SALE, amount: "0" },
    { ...SALE, amount: "-5" },
    { ...SALE, amount: 5 },
    { ...SALE, soldOn: "2026-02-30" },
    { ...SALE, soldOn: tomorrow },
    { ...SALE, note: "a".repeat(201) },
  ]) {
    await assert.rejects(
      service.add(owner, businessId, wrong),
      JSON.stringify(wrong)
    )
  }
  assert.deepEqual(await db.select().from(businessSales), [])
})

test("a business with sales stays", async () => {
  const businessId = await addProfile(owner)
  const id = crypto.randomUUID()
  await service.add(owner, businessId, SALE, id)
  await assert.rejects(
    taxes.remove(owner, businessId),
    code("tax_profile.in_use")
  )
  await service.remove(owner, id)
  await taxes.remove(owner, businessId)
})

test("without sales there is no loss, only what was spent", () => {
  assert.deepEqual(resultOf(soldSen([]), 500), {
    label: "Belanja",
    sen: 500,
    isLoss: false,
  })
  assert.deepEqual(resultOf(soldSen([{ amountSen: 410 }]), 495), {
    label: "Anggaran rugi",
    sen: 85,
    isLoss: true,
  })
  assert.equal(resultOf(900, 400).sen, 500)
})
