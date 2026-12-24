import assert from "node:assert/strict"
import { test } from "node:test"

import { eq } from "drizzle-orm"

import { createTestDatabase } from "./test-database.ts"
import {
  circleEvents,
  circleMembers,
  circles,
  linkedAccounts,
  passkeys,
  persons,
  providerKeys,
  sessions,
  sessionTokens,
  users,
} from "./schema/index.ts"

test("a circle keeps its people to itself, and takes them along when deleted", async (t) => {
  const { db, dispose } = await createTestDatabase()
  t.after(dispose)
  const [user] = await db
    .insert(users)
    .values({ email: "a@example.com", displayName: "A" })
    .returning()
  const [mine, other] = await db
    .insert(circles)
    .values([{ name: "Keluarga A" }, { name: "Keluarga B" }])
    .returning()
  await db.insert(circleMembers).values([
    { circleId: mine.id, userId: user.id, role: "owner" },
    { circleId: other.id, userId: user.id, role: "viewer" },
  ])
  const [mak] = await db
    .insert(persons)
    .values({ circleId: mine.id, fullName: "Mak" })
    .returning()

  // How every later tenant table points at a person.
  await db.run(`create table notes (person_id text, circle_id text,
    foreign key (person_id, circle_id) references persons (id, circle_id) on delete cascade)`)
  await db.run(`insert into notes values ('${mak.id}', '${mine.id}')`)
  await assert.rejects(async () =>
    db.run(`insert into notes values ('${mak.id}', '${other.id}')`)
  )

  await assert.rejects(async () =>
    db.insert(users).values({ email: "B@example.com", displayName: "B" })
  )
  await db.delete(circles)
  assert.equal((await db.select().from(persons)).length, 0)
  assert.equal((await db.select().from(circleMembers)).length, 0)
  assert.equal((await db.select().from(users)).length, 1)
})

test("the database itself refuses broken circles", async (t) => {
  const { db, dispose } = await createTestDatabase()
  t.after(dispose)
  const [siti, ali] = await db
    .insert(users)
    .values([
      { email: "siti@example.com", displayName: "Siti" },
      { email: "ali@example.com", displayName: "Ali" },
    ])
    .returning()
  const [circle] = await db
    .insert(circles)
    .values({ name: "Keluarga" })
    .returning()
  const circleId = circle.id
  await db
    .insert(circleMembers)
    .values({ circleId, userId: siti.id, role: "owner" })

  const refused = {
    "an empty circle name": () => db.insert(circles).values({ name: "  " }),
    "an empty person name": () =>
      db.insert(persons).values({ circleId, fullName: " " }),
    "a second owner": () =>
      db
        .insert(circleMembers)
        .values({ circleId, userId: ali.id, role: "owner" }),
    "deleting the owner's account": () =>
      db.delete(users).where(eq(users.id, siti.id)),
    "an unknown role in the history": () =>
      db.insert(circleEvents).values({
        circleId,
        action: "role_changed",
        subject: "Ali",
        toRole: "raja",
      }),
    "a person linked to a non-member": () =>
      db
        .insert(persons)
        .values({ circleId, fullName: "Mak", linkedUserId: ali.id }),
  }
  for (const [what, run] of Object.entries(refused)) {
    await assert.rejects(async () => run(), what)
  }

  const mak = { circleId, fullName: "Mak", linkedUserId: siti.id }
  await db.insert(persons).values(mak)
  await assert.rejects(async () =>
    db.insert(persons).values({ ...mak, fullName: "Lain" })
  )
})

test("one person can sign in with Google, a passkey and a phone", async (t) => {
  const { db, dispose } = await createTestDatabase()
  t.after(dispose)
  // No password: `user_credentials` stays empty.
  const [siti, ali] = await db
    .insert(users)
    .values([
      { email: "siti@example.com", displayName: "Siti" },
      { email: "ali@example.com", displayName: "Ali" },
    ])
    .returning()
  const google = { provider: "google", subject: "g-1" } as const
  await db.insert(linkedAccounts).values({ ...google, userId: siti.id })
  // One Google account never opens two people's accounts.
  await assert.rejects(async () =>
    db.insert(linkedAccounts).values({ ...google, userId: ali.id })
  )
  await db.insert(passkeys).values({
    credentialId: "c-1",
    publicKey: "key",
    userId: siti.id,
    name: "Telefon",
    transports: ["internal"],
  })
  const [passkey] = await db.select().from(passkeys)
  assert.deepEqual(passkey.transports, ["internal"])

  const expiresAt = new Date(Date.now() + 1000)
  const [phone] = await db
    .insert(sessions)
    .values({ userId: siti.id, client: "mobile", expiresAt })
    .returning()
  await db.insert(sessionTokens).values([
    { tokenHash: "a", sessionId: phone.id, kind: "access", expiresAt },
    { tokenHash: "r1", sessionId: phone.id, kind: "refresh", expiresAt },
    { tokenHash: "r2", sessionId: phone.id, kind: "refresh", expiresAt },
  ])
  // Signing one phone out takes every token it holds.
  await db.delete(sessions).where(eq(sessions.id, phone.id))
  assert.equal((await db.select().from(sessionTokens)).length, 0)

  await db.delete(users).where(eq(users.id, siti.id))
  assert.equal((await db.select().from(linkedAccounts)).length, 0)
  assert.equal((await db.select().from(passkeys)).length, 0)
})

test("an outside API key belongs to one circle and goes with it", async (t) => {
  const { db, dispose } = await createTestDatabase()
  t.after(dispose)
  const [mine, other] = await db
    .insert(circles)
    .values([{ name: "Keluarga A" }, { name: "Keluarga B" }])
    .returning()
  const key = {
    provider: "anthropic",
    name: "Utama",
    encryptedKey: "...",
    masterKeyVersion: 1,
    hint: "wxyz",
  }
  await db.insert(providerKeys).values([
    { ...key, circleId: mine.id },
    { ...key, circleId: other.id },
  ])
  await assert.rejects(async () =>
    db.insert(providerKeys).values({ ...key, circleId: mine.id })
  )
  // A whole key pasted into the visible hint is refused.
  await assert.rejects(async () =>
    db
      .insert(providerKeys)
      .values({ ...key, name: "Lain", hint: "sk-secret", circleId: mine.id })
  )
  await db.delete(circles).where(eq(circles.id, mine.id))
  const left = await db.select().from(providerKeys)
  assert.deepEqual(
    left.map((row) => row.circleId),
    [other.id]
  )
})
