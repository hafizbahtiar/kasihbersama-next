import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  addresses,
  personalTasks,
  rateLimits,
  taxProfiles,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import { MyInvois } from "../../../infrastructure/lhdn/my-invois.ts"
import { SecretBox } from "../../../infrastructure/security/secret-box.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { planOf } from "../../plans/lib/plan.ts"
import { asMessage } from "../lib/tax-profile.ts"
import { D1TaxProfileRepository } from "../repositories/d1-tax-profile-repository.ts"
import { MAX_TAX_PROFILES } from "../types/tax-profile.ts"
import { TaxProfileService } from "./tax-profile-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: TaxProfileService
let owner: AuthUser
let stranger: AuthUser

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
/** A stand-in for LHDN, which knows only `pairs`. */
class FakeLhdn {
  pairs = ["IG115002000 NRIC 900101140000"]
  logins = 0
  checks = 0
  status?: number
  expired = false
  fetcher = (async (input: string, init: RequestInit = {}) => {
    const { pathname, searchParams } = new URL(input)
    if (pathname === "/connect/token") {
      this.logins++
      const body = init.body as URLSearchParams
      return body.get("client_secret") === "secret"
        ? Response.json({
            access_token: `token-${this.logins}`,
            expires_in: 3600,
          })
        : Response.json({ error: "invalid_client" }, { status: 400 })
    }
    this.checks++
    const { Authorization } = init.headers as Record<string, string>
    if (this.expired && Authorization === "Bearer token-1") {
      return new Response(null, { status: 401 })
    }
    if (this.status) {
      return new Response(null, { status: this.status })
    }
    const pair = `${pathname.split("/").at(-1)} ${searchParams.get("idType")} ${searchParams.get("idValue")}`
    return new Response(null, { status: this.pairs.includes(pair) ? 200 : 404 })
  }) as typeof fetch
}
const withKey = (byte: number, lhdn?: FakeLhdn, clientSecret = "secret") =>
  new TaxProfileService({
    repository: new D1TaxProfileRepository(db),
    getSecretBox: () => new SecretBox(Buffer.alloc(32, byte)),
    lhdn:
      lhdn &&
      new MyInvois({
        baseUrl: "https://lhdn.test",
        clientId: "id",
        clientSecret,
        fetcher: lhdn.fetcher,
      }),
    limiter: new RateLimiter(db),
  })
const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const addAddress = async (user: AuthUser) => {
  const [{ id }] = await db
    .insert(addresses)
    .values({
      userId: user.id,
      label: "Rumah",
      line: "No. 5",
      postcode: "43000",
      city: "Kajang",
      state: "Selangor",
    })
    .returning()
  return id
}
const ME = {
  idType: "NRIC" as const,
  name: "Along binti Contoh",
  idNumber: "900101-14-0000",
  tin: "ig 115002000",
  sstNo: "",
  email: "",
  phone: "",
  addressId: "",
}
const SHOP = {
  ...ME,
  idType: "BRN" as const,
  name: "Kedai Contoh Sdn Bhd",
  idNumber: "202001234567",
  tin: "C2584563200",
  sstNo: "W10-1808-32000001",
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(users)
  service = withKey(1)
  owner = await addUser("pemilik")
  stranger = { ...(await addUser("orang-luar")), isSuperAdmin: true }
})

test("oneself and a business are kept, with the numbers encrypted", async () => {
  const addressId = await addAddress(owner)
  await service.add(owner, { ...ME, addressId })
  await service.add(owner, SHOP)
  const [me, shop] = await service.list(owner)
  assert.deepEqual([me.idNumber, me.tin], ["900101140000", "IG115002000"])
  assert.equal(me.address, "No. 5, 43000 Kajang, Selangor")
  assert.equal(shop.sstNo, SHOP.sstNo)
  assert.equal(
    asMessage(me),
    "Nama: Along binti Contoh\nTIN: IG115002000\nNo. MyKad: 900101140000\nAlamat: No. 5, 43000 Kajang, Selangor"
  )
  const stored = JSON.stringify(await db.select().from(taxProfiles))
  assert.ok(!stored.includes("900101140000") && !stored.includes("IG115002000"))

  // Without its address it stays; without its key, only the numbers are gone.
  await db.delete(addresses)
  assert.equal((await service.list(owner))[0].address, "")
  const [locked] = await withKey(2).list(owner)
  assert.deepEqual(
    [locked.name, locked.tin, locked.idNumber],
    [ME.name, "", ""]
  )
})

test("the page gets enough to tell them apart, and no whole number", async () => {
  await service.add(owner, ME)
  await service.add(owner, { ...ME, tin: "" })
  const [both, one] = await service.listSummaries(owner)
  assert.deepEqual(
    [both.tin, both.idNumber, both.hasBoth],
    ["IG••••000", "90••••000", true]
  )
  assert.deepEqual([one.tin, one.hasBoth], ["", false])
  assert.doesNotMatch(JSON.stringify([both, one]), /115002000|900101140000/)
  assert.equal((await service.get(owner, both.id)).tin, "IG115002000")
  await assert.rejects(
    service.get(stranger, both.id),
    code("tax_profile.not_found")
  )
})

test("with a lost key, LHDN's old answer is gone, and nothing leaks", async (t) => {
  const lhdn = new FakeLhdn()
  await service.add(owner, ME)
  const [{ id }] = await service.list(owner)
  await withKey(1, lhdn).check(owner, id)
  const log = t.mock.method(console, "error", () => {})
  const other = withKey(2, lhdn)
  assert.equal((await other.list(owner))[0].checkedAt, null)
  const [summary] = await other.listSummaries(owner)
  assert.deepEqual([summary.isReadable, summary.checkedAt], [false, null])
  await assert.rejects(
    other.check(owner, id),
    code("tax_profile.check.incomplete")
  )
  assert.doesNotMatch(
    JSON.stringify(log.mock.calls.map(({ arguments: it }) => String(it))),
    /115002000|900101140000/
  )
  // Typed again, it can be checked again.
  await other.edit(owner, id, ME)
  await other.check(owner, id)
  assert.notEqual((await other.list(owner))[0].checkedAt, null)
})

test("an address or id of someone else never comes through", async () => {
  const theirs = await addAddress(stranger)
  const id = crypto.randomUUID()
  await service.add(owner, ME, id)
  // As an old row could be, whatever the service allows now.
  await db.update(taxProfiles).set({ addressId: theirs })
  assert.equal((await service.list(owner))[0].address, "")
  await assert.rejects(service.add(stranger, ME, id))
  assert.deepEqual(await service.list(stranger), [])
})

test("nobody reaches someone else's, nor their address through it", async () => {
  await service.add(owner, ME)
  const [me] = await service.list(owner)
  assert.deepEqual(await service.list(stranger), [])
  await assert.rejects(
    service.edit(stranger, me.id, SHOP),
    code("tax_profile.not_found")
  )
  await assert.rejects(
    service.remove(stranger, me.id),
    code("tax_profile.not_found")
  )
  assert.deepEqual(await service.list(owner), [me])

  const theirs = await addAddress(owner)
  await service.add(stranger, { ...ME, addressId: theirs })
  const [copy] = await service.list(stranger)
  assert.deepEqual([copy.addressId, copy.address], ["", ""])
  await service.edit(stranger, copy.id, { ...ME, addressId: theirs })
  assert.equal((await service.list(stranger))[0].address, "")

  await service.edit(owner, me.id, SHOP)
  assert.equal((await service.list(owner))[0].tin, SHOP.tin)
  await service.remove(owner, me.id)
  assert.deepEqual(await service.list(owner), [])
})

test("the limit holds for many at once, and sent again it is still one", async () => {
  const id = crypto.randomUUID()
  await service.add(owner, ME, id)
  await service.add(owner, ME, id)
  assert.equal((await service.list(owner)).length, 1)
  const tries = await Promise.allSettled(
    Array.from({ length: MAX_TAX_PROFILES + 2 }, () => service.add(owner, ME))
  )
  assert.equal(tries.filter(({ status }) => status === "rejected").length, 3)
  assert.equal((await service.list(owner)).length, MAX_TAX_PROFILES)
  await service.add(owner, ME, id)
  await assert.rejects(service.add(owner, ME), code("tax_profile.limit"))
})

test("only sound numbers are kept", async () => {
  await service.add(owner, { ...ME, tin: "" })
  // Either is enough, and an old TIN is put as LHDN wants it now.
  await service.add(owner, { ...ME, idNumber: "", tin: "SG0115002000" })
  await service.add(owner, { ...SHOP, tin: "C0258456322" })
  assert.deepEqual(
    (await service.list(owner)).map(({ tin }) => tin),
    ["", "IG115002000", "C2584563220"]
  )
  for (const wrong of [
    { ...ME, idType: "X" },
    { ...ME, name: " " },
    { ...ME, idNumber: "12345" },
    { ...ME, tin: "123" },
    { ...ME, tin: "", idNumber: "" },
    { ...ME, email: "bukan e-mel" },
    { ...ME, phone: "abc" },
    { ...SHOP, name: "" },
    { ...SHOP, idNumber: "1234567-X" },
    { ...SHOP, sstNo: "W10 <b>" },
    null,
  ]) {
    await assert.rejects(service.add(owner, wrong), JSON.stringify(wrong))
  }
  assert.equal((await service.list(owner)).length, 3)
})

test("LHDN is asked once, and its answer goes when a number changes", async () => {
  const lhdn = new FakeLhdn()
  service = withKey(1, lhdn)
  await service.add(owner, ME)
  await service.add(owner, SHOP)
  const [me, shop] = await service.list(owner)
  await assert.rejects(
    service.check(stranger, me.id),
    code("tax_profile.not_found")
  )
  await service.check(owner, me.id)
  await service.check(owner, me.id)
  assert.equal(lhdn.checks, 1)
  await assert.rejects(
    service.check(owner, shop.id),
    (error: Error) =>
      code("tax_profile.check.mismatch")(error) &&
      error.message.includes("Business Owner")
  )
  assert.equal(lhdn.logins, 1)

  const checked = async () =>
    (await service.list(owner)).map(({ checkedAt }) => checkedAt !== null)
  assert.deepEqual(await checked(), [true, false])
  await service.edit(owner, me.id, {
    ...ME,
    name: "Along",
    phone: "0123456789",
  })
  assert.deepEqual(await checked(), [true, false])
  await service.edit(owner, me.id, { ...ME, idNumber: "900101-14-0001" })
  assert.deepEqual(await checked(), [false, false])
  await service.edit(owner, me.id, { ...ME, tin: "" })
  await assert.rejects(
    service.check(owner, me.id),
    code("tax_profile.check.incomplete")
  )
})

test("changed while LHDN answers, it is not marked", async () => {
  const lhdn = new FakeLhdn()
  service = withKey(1, lhdn)
  await service.add(owner, ME)
  const [me] = await service.list(owner)
  const answer = lhdn.fetcher
  lhdn.fetcher = (async (input: string, init: RequestInit) => {
    if (input.includes("/validate/")) {
      await service.edit(owner, me.id, { ...ME, idNumber: "900101-14-0001" })
    }
    return answer(input, init)
  }) as typeof fetch
  service = withKey(1, lhdn)
  await assert.rejects(service.check(owner, me.id), code("tax_profile.changed"))
  assert.equal((await service.list(owner))[0].checkedAt, null)
})

test("without LHDN, or past the limit, nothing is lost", async () => {
  const lhdn = new FakeLhdn()
  service = withKey(1, lhdn)
  await service.add(owner, ME)
  const [me] = await service.list(owner)
  const fails = (by: TaxProfileService, expected: string) =>
    assert.rejects(by.check(owner, me.id), code(expected))
  await fails(withKey(1), "tax_profile.check.unavailable")
  await fails(withKey(1, lhdn, "wrong"), "tax_profile.check.unavailable")
  for (const status of [403, 429, 500]) {
    lhdn.status = status
    await fails(service, "tax_profile.check.unavailable")
  }
  lhdn.status = undefined
  lhdn.pairs = []
  await assert.rejects(
    service.check(owner, me.id),
    (error: Error) => !error.message.includes("Business Owner")
  )
  for (let tries = 0; tries < 5; tries++) {
    await fails(service, "tax_profile.check.mismatch")
  }
  await fails(service, "rate_limit.exceeded")
  assert.equal((await service.list(owner)).length, 1)
})

test("a login that ended early is made again", async () => {
  const lhdn = new FakeLhdn()
  lhdn.expired = true
  service = withKey(1, lhdn)
  await service.add(owner, ME)
  const [me] = await service.list(owner)
  await service.check(owner, me.id)
  assert.equal(lhdn.logins, 2)
})

test("a business starts with a name, and stays while money is on it", async () => {
  await service.add(owner, ME)
  await service.add(owner, { ...SHOP, idNumber: "", tin: "", sstNo: "" })
  const [business, ...rest] = await service.listBusinesses(owner)
  assert.deepEqual([business.name, rest], [SHOP.name, []])
  assert.deepEqual(await service.listBusinesses(stranger), [])
  await db.insert(personalTasks).values({
    ownerId: owner.id,
    title: "Tepung",
    isBill: true,
    dueOn: "2026-12-26",
    category: "stock",
    businessId: business.id,
  })
  const inUse = code("tax_profile.in_use")
  await assert.rejects(service.remove(owner, business.id), inUse)
  await assert.rejects(service.edit(owner, business.id, ME), inUse)
  await service.edit(owner, business.id, SHOP)
  await db.delete(personalTasks)
  await service.remove(owner, business.id)
  assert.deepEqual(await service.listBusinesses(owner), [])
})

test("the plan's limit of businesses holds, however one more is made", async () => {
  const { businesses } = planOf(owner)
  const tooMany = code("tax_profile.business_limit")
  const tries = await Promise.allSettled(
    Array.from({ length: businesses + 1 }, () => service.add(owner, SHOP))
  )
  assert.equal(tries.filter(({ status }) => status === "rejected").length, 1)
  const [first, ...rest] = await service.listBusinesses(owner)
  assert.equal(rest.length, businesses - 1)
  await assert.rejects(service.add(owner, SHOP), tooMany)
  // Oneself still fits, but cannot be turned into another business.
  const id = crypto.randomUUID()
  await service.add(owner, ME, id)
  await assert.rejects(service.edit(owner, id, SHOP), tooMany)
  await service.edit(owner, first.id, { ...SHOP, name: "Nama baharu" })
  await service.remove(owner, first.id)
  await service.edit(owner, id, SHOP)
})

test("a business has its own name and icon, and only its owner's", async () => {
  await service.add(owner, {
    idType: "BRN",
    name: "Dapur Siti",
    idNumber: "202001234567",
    tin: "C2584563200",
  })
  const [{ id }] = await service.listBusinesses(owner)
  await db.update(taxProfiles).set({ checkedAt: new Date() })
  await service.setIcon(owner, id, "cake")
  await service.renameBusiness(owner, id, "  Dapur   Kak Siti ")
  assert.deepEqual(await service.listBusinesses(owner), [
    { id, name: "Dapur Kak Siti", icon: "cake" },
  ])
  const kept = await service.get(owner, id)
  assert.equal(kept.idNumber, "202001234567")
  // LHDN was asked about the numbers, not the name.
  assert.ok(kept.checkedAt)

  await assert.rejects(service.setIcon(owner, id, "<svg>"))
  await assert.rejects(service.renameBusiness(owner, id, " "))
  for (const attack of [
    () => service.setIcon(stranger, id, "star"),
    () => service.renameBusiness(stranger, id, "Milik saya"),
  ]) {
    await assert.rejects(attack(), code("tax_profile.not_found"))
  }
})

test("changes have a daily limit", async () => {
  await db.delete(rateLimits)
  const id = crypto.randomUUID()
  await service.add(owner, { idType: "BRN", name: "Dapur" }, id)
  await Promise.all(
    Array.from({ length: 199 }, () => service.setIcon(owner, id, "cake"))
  )
  for (const change of [
    () => service.setIcon(owner, id, "cake"),
    () => service.renameBusiness(owner, id, "Lain"),
    () => service.remove(owner, id),
  ]) {
    await assert.rejects(change(), code("rate_limit.exceeded"))
  }
})
