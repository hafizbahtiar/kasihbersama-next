import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { R2Bucket } from "@cloudflare/workers-types"
import { eq, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circles,
  emailTokens,
  sessions,
  systemEvents,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { Mail } from "../../../infrastructure/mail/mailer.ts"
import { FileStore } from "../../../infrastructure/storage/file-store.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1PhotoRepository } from "../../tasks/repositories/d1-photo-repository.ts"
import { ReceiptPhotos } from "../../tasks/services/receipt-photos.ts"
import { D1AccountRepository } from "../repositories/d1-account-repository.ts"
import { D1DeletedCircleRepository } from "../repositories/d1-deleted-circle-repository.ts"
import { AccountService } from "./account-service.ts"
import { DeletedCircleService } from "./deleted-circle-service.ts"

let db: Database
let bucket: R2Bucket
let dispose: () => Promise<void>
let accounts: AccountService
let erasing: DeletedCircleService
let photos: ReceiptPhotos
let mails: Mail[]
let admin: AuthUser
let along: AuthUser

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === `system.${expected}`
const run = (statement: string) => db.run(sql.raw(statement))

const addUser = async (
  name: string,
  change: Partial<typeof users.$inferInsert> = {}
): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({
      id: name,
      email: `${name}@example.com`,
      displayName: name,
      emailVerifiedAt: new Date(),
      ...change,
    })
    .returning()
  return { ...row, isSuperAdmin: row.platformRole !== null }
}

/** One row in each table that belongs to a circle. */
async function fillCircle(id: string) {
  const into = (table: string, row: Record<string, string | number>) =>
    run(
      `INSERT INTO ${table} (${Object.keys(row).join()}) VALUES (${Object.values(row).map((it) => (typeof it === "string" ? `'${it}'` : it))})`
    )
  const own = { id: `${id}-row`, circle_id: id, created_at: 1 }
  await into("circles", { id, name: id, created_at: 1 })
  await into("circle_members", {
    circle_id: id,
    user_id: "along",
    role: "owner",
    joined_at: 1,
  })
  await into("circle_events", { ...own, action: "created", subject: id })
  await into("circle_invitations", {
    ...own,
    email: "x@example.com",
    role: "viewer",
    expires_at: 1,
  })
  await into("persons", { ...own, full_name: "Mak", linked_user_id: "along" })
  await into("tasks", {
    ...own,
    title: "Klinik",
    person_id: own.id,
    assignee_id: "along",
  })
  await into("calendar_events", { ...own, title: "Raya", day: "2027-03-10" })
  await into("provider_keys", {
    ...own,
    provider: "x",
    name: "x",
    encrypted_key: "x",
    master_key_version: 1,
    hint: "x",
  })
  await into("profile_shares", { circle_id: id, user_id: "along" })
  await into("vehicle_shares", {
    circle_id: id,
    vehicle_id: "myvi",
    owner_id: "along",
    level: "info",
  })
  await bucket.put(`receipts/circles/${id}/one.jpg`, "x")
}

const keys = async () =>
  (await bucket.list()).objects.map(({ key }) => key).sort()

before(async () => {
  ;({ db, bucket, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  for (const table of [
    "circles",
    "vehicles",
    "users",
    "system_events",
    "rate_limits",
  ]) {
    await run(`DELETE FROM ${table}`)
  }
  for (const key of await keys()) {
    await bucket.delete(key)
  }
  admin = await addUser("admin", { platformRole: "super_admin" })
  along = await addUser("along")
  await run(
    "INSERT INTO vehicles (id, owner_id, name, plate, kind, created_at, numbers_at) VALUES ('myvi', 'along', 'Myvi', 'ABC1234', 'car', 1, 1)"
  )
  mails = []
  const limiter = new RateLimiter(db)
  photos = new ReceiptPhotos({
    repository: new D1PhotoRepository(db),
    files: new FileStore(bucket),
    limiter,
  })
  accounts = new AccountService({
    repository: new D1AccountRepository(db),
    limiter,
    getMailer: () => ({ send: async (mail) => void mails.push(mail) }),
    appUrl: "https://app.example",
    defer: (work) => void work(),
  })
  erasing = new DeletedCircleService({
    repository: new D1DeletedCircleRepository(db),
    photos,
    limiter,
  })
})

test("suspending ends every login, and lifting it revives none", async () => {
  await db.insert(sessions).values({
    userId: along.id,
    client: "web",
    expiresAt: new Date(Date.now() + 60_000),
  })
  await db.insert(emailTokens).values({
    tokenHash: "x",
    userId: along.id,
    purpose: "reset_password",
    expiresAt: new Date(Date.now() + 60_000),
  })
  const statusOf = async (id: string) =>
    (await accounts.list(admin)).find((row) => row.id === id)!.status

  await accounts.setSuspended(admin, along.id, true)
  assert.equal(await statusOf(along.id), "suspended")
  assert.equal((await db.select().from(sessions)).length, 0)
  assert.equal((await db.select().from(emailTokens)).length, 0)
  await assert.rejects(
    accounts.setSuspended(admin, along.id, true),
    code("account.unchanged")
  )
  await accounts.setSuspended(admin, along.id, false)
  assert.equal(await statusOf(along.id), "active")
  assert.equal((await db.select().from(sessions)).length, 0)
  assert.deepEqual(
    mails.map(({ to, subject }) => `${to}: ${subject}`),
    [
      "along@example.com: Akaun anda digantung",
      "along@example.com: Akaun anda dipulihkan",
    ]
  )

  // Nobody confirmed this address, so its owner may never have heard of us.
  const stranger = await addUser("stranger", { emailVerifiedAt: null })
  assert.equal(await statusOf(stranger.id), "unverified")
  await accounts.setSuspended(admin, stranger.id, true)
  await accounts.setSuspended(admin, stranger.id, false)
  assert.equal(mails.length, 2)

  // Each is on record once, also that nothing changed the second time.
  assert.deepEqual(
    (await db.select().from(systemEvents))
      .map(({ actorId, action, userId }) => `${actorId} ${action} ${userId}`)
      .sort(),
    [
      "admin account_restored along",
      "admin account_restored stranger",
      "admin account_suspended along",
      "admin account_suspended stranger",
    ]
  )
})

test("only a super admin may, and never to a super admin", async () => {
  const other = await addUser("other", { platformRole: "super_admin" })
  await fillCircle("c")
  await db.update(circles).set({ deletedAt: new Date() })
  for (const attack of [
    () => accounts.list(along),
    () => accounts.setSuspended(along, other.id, true),
    () => accounts.setSuspended(along, along.id, false),
    () => erasing.list(along),
    () => erasing.erase(along, "c", "c"),
  ]) {
    await assert.rejects(attack, code("forbidden"))
  }
  for (const id of [admin.id, other.id]) {
    await assert.rejects(
      accounts.setSuspended(admin, id, true),
      code("account.super_admin")
    )
  }
  for (const id of ["nobody", null, {}]) {
    await assert.rejects(accounts.setSuspended(admin, id, true))
  }
  await assert.rejects(
    accounts.setSuspended(admin, along.id, "yes"),
    code("choice.invalid")
  )

  // Lost the role after the page was opened: the database still refuses.
  await db
    .update(users)
    .set({ platformRole: null })
    .where(eq(users.id, admin.id))
  await assert.rejects(
    accounts.setSuspended(admin, along.id, true),
    code("account.unchanged")
  )
  await assert.rejects(erasing.erase(admin, "c", "c"), code("not_found"))
  assert.equal((await db.select().from(circles)).length, 1)
  assert.equal((await keys()).length, 1)
  assert.equal((await db.select().from(systemEvents)).length, 0)
  assert.equal(mails.length, 0)
})

test("erasing a deleted circle leaves nothing of it, and nothing else changes", async (t) => {
  await fillCircle("c")
  await fillCircle("cc")
  const tables = (
    await db.all<{ name: string }>(
      sql`select m.name from sqlite_master m join pragma_table_info(m.name) c
        where m.type = 'table' and c.name = 'circle_id'`
    )
  ).map(({ name }) => name)
  const rowsOf = async (id: string) =>
    Promise.all(
      tables.map(async (name) => {
        const [{ n }] = await db.all<{ n: number }>(
          sql.raw(`select count(*) n from "${name}" where circle_id = '${id}'`)
        )
        return `${name}: ${n}`
      })
    )
  const full = tables.map((name) => `${name}: 1`)
  // A new table of a circle must be filled above, or this proves nothing.
  assert.deepEqual(await rowsOf("c"), full)

  // Still in use.
  await assert.rejects(erasing.erase(admin, "c", "c"), code("not_found"))
  assert.equal((await keys()).length, 2)
  assert.deepEqual(await erasing.list(admin), [])

  await db
    .update(circles)
    .set({ deletedAt: new Date() })
    .where(eq(circles.id, "c"))
  const [listed] = await erasing.list(admin)
  assert.equal(listed.ownerEmail, along.email)
  await assert.rejects(erasing.erase(admin, "c", "cc"), code("circle.name"))
  assert.deepEqual(await rowsOf("c"), full)

  // The storage fails after the circle is gone: asked again, it is finished.
  const fail = t.mock.method(photos, "eraseCircle", () =>
    Promise.reject(new Error("R2"))
  )
  t.mock.method(console, "error", () => {})
  await assert.rejects(erasing.erase(admin, "c", "c"), code("circle.pictures"))
  assert.equal((await keys()).length, 2)
  fail.mock.restore()
  await assert.rejects(erasing.erase(admin, "cc", "cc"), code("not_found"))
  await erasing.erase(admin, "c", "c")
  const [event, ...more] = await db.select().from(systemEvents)
  assert.deepEqual(
    [event.action, event.subject, more],
    ["circle_erased", "c", []]
  )
  assert.deepEqual(
    await rowsOf("c"),
    tables.map((name) => `${name}: 0`)
  )
  assert.deepEqual(await rowsOf("cc"), full)
  assert.deepEqual(await keys(), ["receipts/circles/cc/one.jpg"])
  assert.deepEqual(await db.all(sql`pragma foreign_key_check`), [])
  assert.equal((await db.select().from(users)).length, 2)
})

test("a stolen login cannot suspend or erase everything at once", async () => {
  for (let at = 0; at < 50; at++) {
    await assert.rejects(erasing.erase(admin, "x", "x"), code("not_found"))
  }
  const isLimited = (error: unknown) =>
    (error as { code?: string }).code === "rate_limit.exceeded"
  await assert.rejects(erasing.erase(admin, "x", "x"), isLimited)
  await assert.rejects(accounts.setSuspended(admin, along.id, true), isLimited)
})
