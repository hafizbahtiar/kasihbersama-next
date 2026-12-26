import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { R2Bucket } from "@cloudflare/workers-types"
import { sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circles,
  fileErasures,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { Mail } from "../../../infrastructure/mail/mailer.ts"
import { FileStore } from "../../../infrastructure/storage/file-store.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import { D1AddressRepository } from "../../profile/repositories/d1-address-repository.ts"
import { D1AvatarRepository } from "../../profile/repositories/d1-avatar-repository.ts"
import { D1ProfileRepository } from "../../profile/repositories/d1-profile-repository.ts"
import { AddressService } from "../../profile/services/address-service.ts"
import { AvatarService } from "../../profile/services/avatar-service.ts"
import { ProfileService } from "../../profile/services/profile-service.ts"
import { D1CatalogRepository } from "../../system/repositories/d1-catalog-repository.ts"
import { D1PhotoRepository } from "../../tasks/repositories/d1-photo-repository.ts"
import { ReceiptPhotos } from "../../tasks/services/receipt-photos.ts"
import { D1VehicleRepository } from "../../vehicles/repositories/d1-vehicle-repository.ts"
import { VehicleService } from "../../vehicles/services/vehicle-service.ts"
import { D1AccountRepository } from "../repositories/d1-account-repository.ts"
import { AccountService } from "./account-service.ts"
import { OwnDataService } from "./own-data-service.ts"

const PROOF = { password: "betul", code: "" }
const IP = "203.0.113.1"

let db: Database
let bucket: R2Bucket
let dispose: () => Promise<void>
let accounts: AccountService
let ownData: OwnDataService
let photos: ReceiptPhotos
let mails: Mail[]
let along: AuthUser
/** Happens between the first check and the end. */
let meanwhile: () => Promise<unknown>

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected

type Row = Record<string, string | number>
const into = (table: string, row: Row) =>
  db.run(
    sql.raw(
      `INSERT INTO ${table} (${Object.keys(row).join()}) VALUES (${Object.values(
        row
      ).map((it) =>
        typeof it === "string" ? `'${it.replaceAll("'", "''")}'` : it
      )})`
    )
  )
const keys = async () =>
  (await bucket.list()).objects.map(({ key }) => key).sort()

/** Every table, with what is in it as text. */
async function everything() {
  const tables = await db.all<{ name: string }>(
    sql`select name from sqlite_master where type = 'table'
      and name not like 'sqlite%' and name not like '\\_cf%' escape '\\'`
  )
  const all: Record<string, string> = {}
  for (const { name } of tables) {
    all[name] = JSON.stringify(await db.all(sql.raw(`select * from "${name}"`)))
  }
  return all
}

async function addUser(id: string, avatarId: string | null = null) {
  const [row] = await db
    .insert(users)
    .values({
      id,
      email: `${id}@example.com`,
      displayName: `Nama ${id}`,
      emailVerifiedAt: new Date(),
      avatarId,
    })
    .returning()
  return { ...row, isSuperAdmin: false }
}

const addCircle = async (id: string, members: [string, string][]) => {
  await into("circles", { id, name: `Circle ${id}`, created_at: 1 })
  for (const [user_id, role] of members) {
    await into("circle_members", { circle_id: id, user_id, role, joined_at: 1 })
  }
}

/** `along` in every table that names a person, and a circle with `angah`. */
async function fill() {
  const own = { user_id: "along", created_at: 1 }
  const mine = { owner_id: "along", created_at: 1 }
  await into("system_events", {
    ...own,
    id: "se",
    actor_id: "along",
    action: "account_restored",
  })
  await into("sessions", { ...own, id: "s", client: "web", expires_at: 9e12 })
  await into("user_credentials", { user_id: "along", password_hash: "x" })
  await into("authenticators", {
    ...own,
    id: "a",
    name: "Telefon Along",
    sealed_secret: "x",
    last_step: 0,
  })
  await into("passkeys", {
    ...own,
    credential_id: "p",
    public_key: "x",
    name: "MacBook Along",
    sign_count: 0,
    transports: "[]",
  })
  await into("profiles", {
    user_id: "along",
    phone: "0123456789",
    birth_date: "1990-01-02",
  })
  await into("addresses", {
    ...own,
    id: "ad",
    label: "Rumah",
    line: "12 Jalan Mawar",
    postcode: "43000",
    city: "Kajang",
    state: "Selangor",
  })
  await into("vehicles", {
    ...mine,
    id: "v",
    name: "Myvi Along",
    plate: "ABC1234",
    kind: "car",
    numbers_at: 1,
  })
  await into("vehicle_services", {
    id: "vs",
    vehicle_id: "v",
    kind: "routine",
    serviced_on: "2026-03-04",
    workshop: "Bengkel Ali",
    created_at: 1,
  })
  await into("personal_events", {
    ...mine,
    id: "pe",
    title: "Temu janji",
    day: "2026-05-06",
  })
  await into("tax_profiles", {
    ...own,
    id: "tp",
    id_type: "BRN",
    name: "Dapur Along",
    sealed: "x",
  })
  await into("business_customers", {
    ...mine,
    id: "bc",
    business_id: "tp",
    name: "Puan Pelanggan",
    phone: "0120000001",
    line: "12, Jalan Contoh",
    postcode: "43000",
    city: "Kajang",
    state: "Selangor",
  })
  await into("business_sales", {
    ...mine,
    id: "bs",
    customer_id: "bc",
    business_id: "tp",
    sold_on: "2024-05-01",
    amount_sen: 300,
    note: "Gerai along",
  })
  await into("personal_tasks", {
    ...mine,
    id: "pb",
    title: "Kotak kek",
    is_bill: 1,
    category: "packaging",
    due_on: "2026-07-08",
    business_id: "tp",
  })
  await into("personal_tasks", {
    ...mine,
    id: "pt",
    title: "<script>alert(1)</script>",
  })
  await into("personal_tasks", {
    ...mine,
    id: "pr",
    title: "Kedai Pak Mat",
    is_bill: 1,
    is_receipt: 1,
    category: "groceries",
    amount_sen: 1250,
    due_on: "2026-07-08",
    paid_on: "2026-07-08",
    completed_at: 1,
    photo_id: "own",
    items: '[{"name":"Beras","quantity":2,"priceSen":625}]',
  })

  await addCircle("family", [
    ["angah", "owner"],
    ["along", "admin"],
  ])
  const shared = { circle_id: "family", created_at: 1 }
  await into("persons", {
    ...shared,
    id: "mak",
    full_name: "Mak",
    linked_user_id: "along",
  })
  await into("tasks", {
    ...shared,
    id: "t1",
    title: "Hantar mak",
    created_by: "along",
    assignee_id: "along",
  })
  await into("tasks", {
    ...shared,
    id: "t2",
    title: "Rahsia angah",
    created_by: "angah",
  })
  await into("calendar_events", {
    ...shared,
    id: "e",
    title: "Kenduri",
    day: "2026-09-10",
    created_by: "along",
  })
  await into("circle_events", {
    ...shared,
    id: "h",
    actor_id: "along",
    action: "created",
    subject: "x",
  })
  await into("circle_invitations", {
    ...shared,
    id: "i",
    email: "x@example.com",
    role: "viewer",
    invited_by: "along",
    expires_at: 9e12,
  })
  await into("profile_shares", {
    circle_id: "family",
    user_id: "along",
    phone: 1,
  })
  await into("vehicle_shares", {
    circle_id: "family",
    vehicle_id: "v",
    owner_id: "along",
    level: "info",
  })
  await addCircle("others", [["angah", "owner"]])
  await into("circle_invitations", {
    id: "i2",
    circle_id: "others",
    created_at: 1,
    email: "along@example.com",
    role: "viewer",
    invited_by: "angah",
    expires_at: 9e12,
  })

  await addCircle("solo", [["along", "owner"]])
  await into("tasks", {
    id: "t3",
    circle_id: "solo",
    title: "Sendiri",
    created_at: 1,
  })
  // Closed long ago, though someone else is still written in it.
  await addCircle("closed", [
    ["along", "owner"],
    ["angah", "viewer"],
  ])
  await db.run(sql`update circles set deleted_at = 1 where id = 'closed'`)

  for (const key of [
    "avatars/face",
    "receipts/users/along/own.jpg",
    "receipts/circles/solo/x.jpg",
    "receipts/circles/closed/x.jpg",
    "receipts/circles/family/x.jpg",
    "receipts/users/angah/x.jpg",
  ]) {
    await bucket.put(key, "gambar")
  }
}

before(async () => {
  ;({ db, bucket, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  for (const table of [
    "circles",
    "users",
    "rate_limits",
    "system_events",
    "file_erasures",
  ]) {
    await db.run(sql.raw(`DELETE FROM ${table}`))
  }
  for (const key of await keys()) {
    await bucket.delete(key)
  }
  along = await addUser("along", "face")
  await addUser("angah")
  mails = []
  meanwhile = async () => {}

  const repository = new D1AccountRepository(db)
  const files = new FileStore(bucket)
  const limiter = new RateLimiter(db)
  const circleRepository = new D1CircleRepository(db)
  photos = new ReceiptPhotos({
    repository: new D1PhotoRepository(db),
    files,
    limiter,
  })
  const avatars = new AvatarService({
    repository: new D1AvatarRepository(db),
    files,
    limiter,
  })
  accounts = new AccountService({
    repository,
    confirm: async (_, { password }) => {
      if (password !== PROOF.password) {
        throw new AppError("auth.credentials.invalid", "Kata laluan salah.")
      }
      await meanwhile()
    },
    receipts: photos,
    avatars,
    getMailer: () => ({ send: async (mail) => void mails.push(mail) }),
    appUrl: "https://app.example",
    defer: (work) => void work(),
  })
  ownData = new OwnDataService({
    repository,
    profiles: new ProfileService({
      repository: new D1ProfileRepository(db),
      circles: circleRepository,
    }),
    addresses: new AddressService(new D1AddressRepository(db)),
    taxProfiles: {
      list: async () => [],
      listBusinesses: async ({ id }) =>
        id === "along" ? [{ id: "tp", name: "Dapur <b>Along</b>" }] : [],
    },
    vehicles: new VehicleService({
      repository: new D1VehicleRepository(db),
      circles: circleRepository,
      catalog: new D1CatalogRepository(db),
      limiter,
    }),
    avatars,
    receipts: photos,
    limiter,
  })
})

test("erasing an account leaves no trace of the person, and the family's records stay", async () => {
  await fill()
  assert.deepEqual(await accounts.listOwnedCircles(along), {
    shared: [],
    alone: [{ id: "solo", name: "Circle solo" }],
  })
  await accounts.erase(along, PROOF, IP)

  // Looks everywhere, so a table added later is covered too.
  for (const [table, content] of Object.entries(await everything())) {
    assert.ok(!/along/i.test(content), `${table}: ${content}`)
  }
  assert.deepEqual(await db.all(sql`pragma foreign_key_check`), [])
  assert.deepEqual(await keys(), [
    "receipts/circles/family/x.jpg",
    "receipts/users/angah/x.jpg",
  ])
  assert.deepEqual(
    (await db.select().from(circles)).map(({ id }) => id).sort(),
    ["family", "others"]
  )
  const all = await everything()
  for (const [table, kept] of [
    ["tasks", "Hantar mak"],
    ["tasks", "Rahsia angah"],
    ["calendar_events", "Kenduri"],
    ["persons", "Mak"],
    ["circle_events", '"left"'],
    ["users", "angah@example.com"],
  ]) {
    assert.ok(all[table].includes(kept), kept)
  }
  assert.deepEqual(
    mails.map(({ to, subject }) => `${to}: ${subject}`),
    ["along@example.com: Akaun anda sudah dipadam"]
  )
})

test("nothing goes without the password, for a super admin, or while a family depends on them", async () => {
  await fill()
  const before = await everything()
  const files = await keys()
  for (const proof of [{ password: "salah", code: "" }, null, {}]) {
    await assert.rejects(
      accounts.erase(along, proof, IP),
      code("auth.credentials.invalid")
    )
  }
  await assert.rejects(
    accounts.erase({ ...along, isSuperAdmin: true }, PROOF, IP),
    code("account.super_admin")
  )
  assert.deepEqual(await everything(), before)
  assert.deepEqual(await keys(), files)

  await into("circle_members", {
    circle_id: "solo",
    user_id: "angah",
    role: "viewer",
    joined_at: 1,
  })
  await assert.rejects(
    accounts.erase(along, PROOF, IP),
    code("account.owns_circles")
  )
  assert.deepEqual(await keys(), files)

  // What guards is the SQL: a role or circle gained after the page was opened.
  const repository = new D1AccountRepository(db)
  assert.equal(await repository.erase("along"), false)
  assert.deepEqual(await db.select().from(fileErasures), [])
  await db.run(sql`update circles set deleted_at = 1 where id = 'solo'`)
  await db.run(
    sql`update users set platform_role = 'super_admin' where id = 'along'`
  )
  assert.equal(await repository.erase("along"), false)
  assert.equal((await db.select().from(circles)).length, 4)
  assert.equal(mails.length, 0)
})

test("refused at the last moment, nothing at all is gone", async () => {
  await fill()
  const files = await keys()
  const setOwner = (id: string, before: string) => [
    `update circle_members set role = 'admin' where circle_id = 'family' and user_id = '${before}'`,
    `update circle_members set role = 'owner' where circle_id = 'family' and user_id = '${id}'`,
  ]
  for (const [refusal, change, undo] of [
    [
      "account.changed",
      ["update users set platform_role = 'super_admin' where id = 'along'"],
      ["update users set platform_role = null where id = 'along'"],
    ],
    [
      "account.owns_circles",
      setOwner("along", "angah"),
      setOwner("angah", "along"),
    ],
    // Someone accepts an invitation to the circle that was theirs alone.
    [
      "account.owns_circles",
      [
        "insert into circle_members (circle_id, user_id, role, joined_at) values ('solo', 'angah', 'viewer', 1)",
      ],
      [
        "delete from circle_members where circle_id = 'solo' and role = 'viewer'",
      ],
    ],
  ] as const) {
    let changed: unknown
    meanwhile = async () => {
      for (const statement of change) {
        await db.run(sql.raw(statement))
      }
      changed = await everything()
    }
    await assert.rejects(accounts.erase(along, PROOF, IP), code(refusal))
    assert.deepEqual(await keys(), files)
    assert.deepEqual(await everything(), changed)
    for (const statement of undo) {
      await db.run(sql.raw(statement))
    }
  }
  assert.equal(mails.length, 0)
})

test("pictures that cannot be deleted are noted, and deleted later", async (t) => {
  await fill()
  const log = t.mock.method(console, "error", () => {})
  const eraseUser = photos.eraseUser.bind(photos)
  photos.eraseUser = async () => {
    throw new Error("R2 is away")
  }
  await accounts.erase(along, PROOF, IP)
  // The account is gone and they are told; one failure stops no other picture.
  assert.deepEqual(
    (await db.select().from(users)).map(({ id }) => id),
    ["angah"]
  )
  assert.equal(mails.length, 1)
  const rest = ["receipts/circles/family/x.jpg", "receipts/users/angah/x.jpg"]
  assert.deepEqual(
    await keys(),
    [...rest, "receipts/users/along/own.jpg"].sort()
  )
  const noted = async () =>
    (await db.select().from(fileErasures)).map(
      ({ kind, subjectId }) => `${kind} ${subjectId}`
    )
  assert.deepEqual(await noted(), ["user along"])
  assert.match(String(log.mock.calls[0].arguments[0]), /user along/)

  await accounts.eraseFiles()
  assert.deepEqual(await noted(), ["user along"])
  photos.eraseUser = eraseUser
  await accounts.eraseFiles()
  assert.deepEqual(await noted(), [])
  assert.deepEqual(await keys(), rest)
})

test("stopped right after the database, every picture is still noted", async () => {
  await fill()
  // Changed in another tab: the one of now goes, and not the one of the page.
  await db.run(sql`update users set avatar_id = 'newer' where id = 'along'`)
  await bucket.put("avatars/newer", "gambar")
  await bucket.delete("avatars/face")
  assert.equal(await new D1AccountRepository(db).erase("along"), true)
  assert.equal((await db.select().from(fileErasures)).length, 4)

  // Whoever comes next finishes it.
  await accounts.eraseFiles()
  assert.deepEqual(await db.select().from(fileErasures), [])
  assert.deepEqual(await keys(), [
    "receipts/circles/family/x.jpg",
    "receipts/users/angah/x.jpg",
  ])
})

test("the file holds everything of theirs, nothing of others, and runs nothing", async () => {
  await fill()
  // They left this one: what they added there is no longer theirs to see.
  await into("tasks", {
    id: "t4",
    circle_id: "others",
    title: "Sudah keluar",
    created_by: "along",
    created_at: 1,
  })
  const read = async () => {
    const { name, parts } = await ownData.open(along)
    assert.match(name, /^kasih-bersama-\d{4}-\d\d-\d\d\.html$/)
    let page = ""
    for await (const part of parts) {
      page += part
    }
    return page
  }
  const page = await read()
  for (const mine of [
    "Nama along",
    "along@example.com",
    "012-345 6789",
    "MacBook Along",
    "Telefon Along",
    "12 Jalan Mawar",
    "Myvi Along",
    "ABC1234",
    "Bengkel Ali",
    "Temu janji",
    "Gerai along",
    "Puan Pelanggan",
    "Kedai Pak Mat",
    "RM 12.50",
    "2 x Beras",
    "Hantar mak",
    "Kenduri",
    "Circle family",
    "&lt;script&gt;",
  ]) {
    assert.ok(page.includes(mine), mine)
  }
  for (const other of [
    "<script",
    "Rahsia angah",
    "angah@example.com",
    "Sudah keluar",
    "Circle closed",
  ]) {
    assert.ok(!page.includes(other), other)
  }
  const picture = Buffer.from("gambar").toString("base64")
  assert.equal(page.split(picture).length - 1, 2)
  assert.ok(page.endsWith("</html>\n"))

  // A picture that is gone is said, and the rest still comes.
  await bucket.delete("receipts/users/along/own.jpg")
  assert.ok((await read()).includes("Gambar resit tidak dapat dimuatkan"))
  await Promise.all([1, 2, 3].map(() => ownData.open(along)))
  await assert.rejects(ownData.open(along), code("rate_limit.exceeded"))
})

test("a business's yearly file has that year's spending on it, and nothing else", async () => {
  await fill()
  const paid = async (id: string, day: string, extra: object) =>
    into("personal_tasks", {
      owner_id: "along",
      created_at: 1,
      id,
      title: `Rekod ${id}`,
      is_bill: 1,
      is_receipt: 1,
      category: "stock",
      amount_sen: 1050,
      due_on: day,
      paid_on: day,
      completed_at: 1,
      business_id: "tp",
      ...extra,
    })
  await paid("dua", "2026-12-31", { photo_id: "kek" })
  await paid("satu", "2026-01-01", { category: "packaging" })
  await paid("lama", "2025-12-31", {})
  await bucket.put("receipts/users/along/kek.jpg", "gambar kek")

  const { name, parts } = await ownData.openYear(along, "tp", "2026")
  assert.equal(name, "rekod-dapur-b-along-b-2026.html")
  const page = (await Array.fromAsync(parts)).join("")
  assert.match(page, /RM 21\.00[^]*Rekod<\/dt><dd>2</)
  assert.match(page, /Rekod satu[^]*Rekod dua[^]*data:image\/jpeg/)
  assert.ok(!page.includes("Setiap bulan"))
  // Another year, their own spending, and a bill still to pay.
  for (const other of [
    "Gerai along",
    "Rekod lama",
    "Kedai Pak Mat",
    "Kotak kek",
    "<b>",
  ]) {
    assert.ok(!page.includes(other), other)
  }
  await into("business_sales", {
    ...{ id: "jual", owner_id: "along", business_id: "tp", created_at: 1 },
    customer_id: "bc",
    sold_on: "2026-12-01",
    amount_sen: 5000,
  })
  const again = await ownData.openYear(along, "tp", "2026")
  const withSales = (await Array.fromAsync(again.parts)).join("")
  assert.match(withSales, /Anggaran untung: RM 29\.00/)
  assert.ok(!withSales.includes("Puan Pelanggan"))
  assert.match(
    withSales,
    /Januari 2026<\/td><td>RM 0\.00<\/td><td>RM 10\.50<\/td><td>-RM 10\.50/
  )
  assert.match(
    withSales,
    /Disember 2026<\/td><td>RM 50\.00<\/td><td>RM 10\.50<\/td><td>RM 39\.50/
  )
  for (const [user, id, year] of [
    [{ ...along, id: "angah" }, "tp", "2026"],
    [along, "none", "2026"],
    [along, "tp", "2026-01"],
  ] as const) {
    await assert.rejects(
      ownData.openYear(user, id, year),
      code("own_data.year.not_found")
    )
  }
})
