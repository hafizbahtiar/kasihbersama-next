import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  authenticators,
  backupCodes,
  rateLimits,
  sessions,
  userCredentials,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { SecretBox } from "../../../infrastructure/security/secret-box.ts"
import { hashPassword } from "../lib/password.ts"
import { codeAt, stepAt } from "../lib/totp.ts"
import { D1AuthRepository } from "../repositories/d1-auth-repository.ts"
import { D1SecondStepRepository } from "../repositories/d1-second-step-repository.ts"
import type { Mail } from "../../../infrastructure/mail/mailer.ts"
import type { ConnectInput, SecondStepSetup } from "../types/second-step.ts"
import type { AuthUser } from "../types/auth.ts"
import { AuthService, SESSION_MS } from "./auth-service.ts"
import { SecondStepService } from "./second-step-service.ts"

const EMAIL = "siti@example.com"
const OTHER = "along@example.com"
const PASSWORD = "sepuluh-aksara"
const IP = "203.0.113.1"

let db: Database
let dispose: () => Promise<void>
let auth: AuthService
let second: SecondStepService
let passwordHash: string
let mails: Mail[]

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const INVALID = code("auth.second_step.invalid")

const addUser = async (email: string, platformRole: "super_admin" | null) => {
  const [{ id }] = await db
    .insert(users)
    .values({
      email,
      displayName: "Siti",
      platformRole,
      emailVerifiedAt: new Date(),
    })
    .returning({ id: users.id })
  await db.insert(userCredentials).values({ userId: id, passwordHash })
}
const login = (email = EMAIL) => auth.login(email, PASSWORD, IP)

/** What the phone shows, `steps` half-minutes from now. */
const appCode = (setup: SecondStepSetup, steps = 0) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
  const bits = [...setup.secret]
    .map((char) => alphabet.indexOf(char).toString(2).padStart(5, "0"))
    .join("")
  const bytes = bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2))
  return codeAt(Buffer.from(bytes), stepAt(Date.now()) + steps)
}
const wrongCodeFor = (setup: SecondStepSetup) => {
  const right = [-2, -1, 0, 1, 2].map((steps) => appCode(setup, steps))
  return ["111111", "222222", "333333", "444444", "555555", "666666"].find(
    (guess) => !right.includes(guess)
  )!
}
const input = (setup: SecondStepSetup, typed: string, name = "Telefon") => ({
  name,
  sealed: setup.sealed,
  code: typed,
})
/** Connects the app with the previous code, so the current one is unused. */
const setUp = async (email = EMAIL) => {
  const session = await login(email)
  const setup = await second.startSetup(session)
  const token = await second.finishSetup(
    session,
    input(setup, appCode(setup, -1))
  )
  return { setup, token }
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
  passwordHash = await hashPassword(PASSWORD)
})

after(() => dispose())

beforeEach(async (t) => {
  // Fixed, so no test crosses into the next half-minute.
  ;(t as import("node:test").TestContext).mock.timers.enable({
    apis: ["Date"],
    now: Date.now(),
  })
  await db.batch([db.delete(users), db.delete(rateLimits)])
  const limiter = new RateLimiter(db)
  mails = []
  auth = new AuthService({
    repository: new D1AuthRepository(db),
    limiter,
    getMailer: () => ({ send: async () => {} }),
    confirmSecondStep: (userId, typed) => second.confirmIfOn(userId, typed),
    breachedPasswords: { has: async () => false },
    appUrl: "https://app.test",
    defer: () => {},
  })
  second = new SecondStepService({
    repository: new D1SecondStepRepository(db),
    limiter,
    getSecretBox: () => new SecretBox(Buffer.alloc(32, 1)),
    sessionMs: SESSION_MS,
    getMailer: () => ({
      send: async (mail) => {
        mails.push(mail)
      },
    }),
    appUrl: "https://app.test",
    defer: (work) => void work(),
  })
  await addUser(EMAIL, "super_admin")
})

test("a password alone signs no super admin in", async () => {
  const session = await login()
  assert.equal(await auth.currentUser(session), undefined)
  assert.deepEqual(await second.find(session), { isSetUp: false })

  const { setup, token } = await setUp()
  assert.equal((await auth.currentUser(token))?.isSuperAdmin, true)
  assert.equal(await second.find(token), undefined)

  // Next time: a code, and the session from before it stays worthless.
  const next = await login()
  assert.deepEqual(await second.find(next), { isSetUp: true })
  assert.equal(await auth.currentUser(next), undefined)
  const passed = await second.confirm(next, ` ${appCode(setup)} `)
  assert.notEqual(passed, next)
  assert.equal((await auth.currentUser(passed))?.email, EMAIL)
  assert.equal(await auth.currentUser(next), undefined)
})

test("everyone else signs in with the password only", async () => {
  await addUser(OTHER, null)
  const session = await login(OTHER)
  assert.equal((await auth.currentUser(session))?.email, OTHER)
  assert.equal(await second.find(session), undefined)
  await assert.rejects(second.startSetup(session), code("auth.session.expired"))
})

test("becoming a super admin while signed in still asks for the second step", async () => {
  await addUser(OTHER, null)
  const session = await login(OTHER)
  await db.update(users).set({ platformRole: "super_admin" })
  assert.equal(await auth.currentUser(session), undefined)
  assert.deepEqual(await second.find(session), { isSetUp: false })
})

test("a super admin without any app owes one again, whatever came before", async () => {
  const { user, setup, token } = await turnOn()
  await second.remove(user, await idOf(user, "Telefon"), setup.backupCodes[0])
  assert.ok(await auth.currentUser(token))
  await db.update(users).set({ platformRole: "super_admin" })
  assert.equal(await auth.currentUser(token), undefined)
  assert.deepEqual(await second.find(token), { isSetUp: false })
})

test("only a recent login counts as proof, and only once it is complete", async (t) => {
  const waiting = await login()
  assert.equal(await auth.isRecentLogin(waiting), false)
  const { token } = await setUp()
  assert.equal(await auth.isRecentLogin(token), true)
  assert.equal(await auth.isRecentLogin("bukan-sesi"), false)
  t.mock.timers.reset()
  // Ten minutes and a bit ago.
  const past = new Date(Date.now() - 11 * 60_000)
  await db.update(sessions).set({ createdAt: past })
  assert.equal(await auth.isRecentLogin(token), true)
  await db.update(sessions).set({ secondStepAt: past })
  assert.equal(await auth.isRecentLogin(token), false)
})

test("a code works once, even when sent five times at once", async () => {
  const { setup } = await setUp()
  const logins = await Promise.all([1, 2, 3, 4, 5].map(() => login()))
  const results = await Promise.allSettled(
    logins.map((session) => second.confirm(session, appCode(setup)))
  )
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  // Neither does the older one that connected the app.
  await assert.rejects(
    second.confirm(await login(), appCode(setup, -1)),
    INVALID
  )
})

test("guessing stops after five codes, and a backup code still gets in", async () => {
  const { setup } = await setUp()
  const session = await login()
  const wrong = wrongCodeFor(setup)
  const guesses = await Promise.allSettled(
    Array.from({ length: 8 }, () => second.confirm(session, wrong))
  )
  assert.equal(
    guesses.filter((r) => r.status === "rejected" && INVALID(r.reason)).length,
    5
  )
  // A new login does not reset the count.
  await assert.rejects(
    second.confirm(await login(), appCode(setup)),
    code("auth.second_step.locked")
  )
  const token = await second.confirm(session, setup.backupCodes[0])
  assert.ok(await auth.currentUser(token))
})

test("each backup code works once, however it is typed", async () => {
  const { setup } = await setUp()
  assert.equal(new Set(setup.backupCodes).size, 10)
  const [first, another] = setup.backupCodes
  const typed = first.toLowerCase().replaceAll("-", " ")
  assert.ok(await auth.currentUser(await second.confirm(await login(), typed)))
  await assert.rejects(second.confirm(await login(), first), INVALID)
  const [a, b] = [await login(), await login()]
  const both = await Promise.allSettled([
    second.confirm(a, another),
    second.confirm(b, another),
  ])
  assert.equal(both.filter((r) => r.status === "fulfilled").length, 1)
  assert.equal(await db.$count(backupCodes), 8)
})

test("someone with the password cannot replace the owner's app", async () => {
  const early = await login()
  const mine = await second.startSetup(early)
  const { setup } = await setUp()
  await assert.rejects(
    second.startSetup(early),
    code("auth.second_step.exists")
  )
  await assert.rejects(
    second.finishSetup(early, input(mine, appCode(mine))),
    code("auth.second_step.exists")
  )
  assert.ok(await second.confirm(early, appCode(setup)))
})

test("two setups at once leave one app", async () => {
  const [a, b] = [await login(), await login()]
  const setups = [await second.startSetup(a), await second.startSetup(b)]
  const results = await Promise.allSettled([
    second.finishSetup(a, input(setups[0], appCode(setups[0]))),
    second.finishSetup(b, input(setups[1], appCode(setups[1]))),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
})

test("a setup changed, or made for someone else, is refused", async () => {
  await addUser(OTHER, "super_admin")
  const other = await second.startSetup(await login(OTHER))
  const session = await login()
  const mine = await second.startSetup(session)
  const flipped = Buffer.from(mine.sealed, "base64")
  flipped[20] ^= 1
  for (const [sealed, typed] of [
    [other.sealed, appCode(other)],
    [flipped.toString("base64"), appCode(mine)],
    ["", appCode(mine)],
    [null, appCode(mine)],
    [mine.sealed, wrongCodeFor(mine)],
    [mine.sealed, mine.backupCodes[0]],
    [mine.sealed, null],
  ]) {
    await assert.rejects(
      second.finishSetup(session, {
        name: "Telefon",
        sealed,
        code: typed,
      } as ConnectInput),
      INVALID
    )
  }
  assert.equal((await db.select().from(authenticators)).length, 0)
})

test("the database holds neither the secret nor a backup code", async () => {
  const { setup } = await setUp()
  const stored = JSON.stringify([
    await db.select().from(authenticators),
    await db.select().from(backupCodes),
  ])
  for (const secret of [
    setup.secret,
    ...setup.backupCodes,
    ...setup.backupCodes.map((backupCode) => backupCode.replaceAll("-", "")),
  ]) {
    assert.ok(!stored.includes(secret))
  }
})

test("waiting too long, logging out or being suspended ends the second step", async () => {
  const { setup } = await setUp()
  const expired = code("auth.session.expired")

  const out = await login()
  await auth.logout(out)
  await assert.rejects(second.confirm(out, appCode(setup)), expired)

  const suspended = await login()
  await db.update(users).set({ status: "suspended" })
  await assert.rejects(second.confirm(suspended, appCode(setup)), expired)
  await db.update(users).set({ status: "active" })
  await assert.rejects(second.confirm(suspended, appCode(setup)), expired)

  const late = await login()
  const [latest] = (await db.select().from(sessions)).filter(
    (session) => !session.secondStepAt
  )
  const minutes = (latest.expiresAt.getTime() - Date.now()) / 60_000
  assert.ok(minutes > 14 && minutes <= 15)
  await db.update(sessions).set({ expiresAt: new Date(1) })
  await assert.rejects(second.confirm(late, appCode(setup)), expired)
})

/** An ordinary person who turned the second step on for themselves. */
const turnOn = async () => {
  await addUser(OTHER, null)
  const session = await login(OTHER)
  const user = (await auth.currentUser(session))!
  const setup = second.startAdding(user, true)
  const token = await second.turnOn(
    user,
    session,
    input(setup, appCode(setup, -1))
  )
  return { user, setup, session, token }
}
/** One more device, proved with a backup code of the first. */
const addDevice = async (
  user: AuthUser,
  name: string,
  proof: string
): Promise<SecondStepSetup> => {
  const setup = second.startAdding(user, false)
  await second.addAnother(user, input(setup, appCode(setup, -1), name), proof)
  return setup
}
const names = async (user: AuthUser) =>
  (await second.status(user)).apps.map((app) => app.name)
const idOf = async (user: AuthUser, name: string) =>
  (await second.status(user)).apps.find((app) => app.name === name)!.id

test("anyone can turn it on, and then a password alone is not enough", async () => {
  await addUser("lama@example.com", null)
  const { user, setup, session, token } = await turnOn()
  // The browser that turned it on stays signed in, with a new token.
  assert.equal((await auth.currentUser(token))?.id, user.id)
  assert.equal(await auth.currentUser(session), undefined)
  const status = await second.status(user)
  assert.equal(status.backupCodesLeft, 10)
  assert.deepEqual(Object.keys(status.apps[0]), ["id", "name", "createdAt"])

  const next = await login(OTHER)
  assert.equal(await auth.currentUser(next), undefined)
  assert.deepEqual(await second.find(next), { isSetUp: true })
  await assert.rejects(second.confirm(next, wrongCodeFor(setup)), INVALID)
  const pending = (await db.select().from(sessions)).find(
    (row) => !row.secondStepAt
  )!
  assert.ok(pending.expiresAt.getTime() - Date.now() <= 15 * 60_000)
  assert.ok(await auth.currentUser(await second.confirm(next, appCode(setup))))

  // It changes nothing for anyone else.
  assert.ok(await auth.currentUser(await login("lama@example.com")))
})

test("logins from before it was turned on need a code too", async () => {
  await addUser(OTHER, null)
  const [here, elsewhere] = [await login(OTHER), await login(OTHER)]
  const user = (await auth.currentUser(here))!
  const setup = second.startAdding(user, true)
  await second.turnOn(user, here, input(setup, appCode(setup, -1)))
  assert.equal(await auth.currentUser(elsewhere), undefined)
  assert.deepEqual(await second.find(elsewhere), { isSetUp: true })
})

test("any connected device signs in, until it is removed", async () => {
  const { user, setup } = await turnOn()
  const tablet = await addDevice(user, "Tablet", setup.backupCodes[0])
  assert.deepEqual((await names(user)).sort(), ["Tablet", "Telefon"])
  // One set of backup codes, however many devices.
  assert.deepEqual(tablet.backupCodes, [])
  assert.equal((await second.status(user)).backupCodesLeft, 9)
  for (const app of [setup, tablet]) {
    const token = await second.confirm(await login(OTHER), appCode(app))
    assert.ok(await auth.currentUser(token))
  }

  // The lost phone goes, with a code from the device still here.
  await second.remove(user, await idOf(user, "Telefon"), appCode(tablet, 1))
  assert.deepEqual(await names(user), ["Tablet"])
  await assert.rejects(
    second.confirm(await login(OTHER), appCode(setup, 1)),
    INVALID
  )
  assert.equal((await second.status(user)).backupCodesLeft, 9)
})

test("a password alone adds no device", async () => {
  const { user, setup } = await turnOn()
  const mine = second.startAdding(user, false)
  for (const wrong of [
    wrongCodeFor(setup),
    // A code of the new device proves nothing about the old one.
    appCode(mine),
    appCode(setup, -1),
    "",
    null,
  ]) {
    await assert.rejects(
      second.addAnother(user, input(mine, appCode(mine), "Penceroboh"), wrong),
      INVALID
    )
  }
  await assert.rejects(
    second.turnOn(
      user,
      await login(OTHER),
      input(mine, appCode(mine), "Penceroboh")
    ),
    code("auth.second_step.exists")
  )
  assert.deepEqual(await names(user), ["Telefon"])
  // A wrong code for the new device leaves the backup code unspent.
  await assert.rejects(
    second.addAnother(
      user,
      input(mine, wrongCodeFor(mine), "Tablet"),
      setup.backupCodes[0]
    ),
    INVALID
  )
  assert.equal((await second.status(user)).backupCodesLeft, 10)
})

test("no more than five devices, even when added at once", async () => {
  const { user, setup } = await turnOn()
  for (const n of [2, 3, 4]) {
    await addDevice(user, `Peranti ${n}`, setup.backupCodes[n])
  }
  const results = await Promise.allSettled([
    addDevice(user, "Peranti 5", setup.backupCodes[5]),
    addDevice(user, "Peranti 6", setup.backupCodes[6]),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  await assert.rejects(
    addDevice(user, "Peranti 7", setup.backupCodes[7]),
    code("auth.second_step.limit")
  )
  assert.equal((await names(user)).length, 5)
})

test("device names are plain, short and not repeated", async () => {
  const { user, setup } = await turnOn()
  for (const name of [
    "",
    "  ",
    "x".repeat(41),
    "Kasih Bersama",
    "a\u202eb",
    "telefon",
  ]) {
    await assert.rejects(
      addDevice(user, name, setup.backupCodes[0]),
      code("auth.second_step.name")
    )
  }
  assert.equal((await second.status(user)).backupCodesLeft, 10)
})

test("a device gets another name, but not one of its neighbours'", async () => {
  const { user, setup } = await turnOn()
  await addDevice(user, "Tablet", setup.backupCodes[0])
  const phone = await idOf(user, "Telefon")
  const taken = code("auth.second_step.name")
  await assert.rejects(second.rename(user, phone, " TABLET "), taken)
  await assert.rejects(second.rename(user, phone, "x".repeat(41)), taken)
  // Its own name in another spelling is fine.
  await second.rename(user, phone, "telefon")
  await second.rename(user, phone, "iPhone 15")
  assert.deepEqual(await names(user), ["iPhone 15", "Tablet"])

  await addUser("lain@example.com", null)
  const stranger = (await auth.currentUser(await login("lain@example.com")))!
  for (const wrong of [phone, null, "tiada"]) {
    await assert.rejects(
      second.rename(stranger, wrong, "Dicuri"),
      code("auth.second_step.gone")
    )
  }
  assert.deepEqual(await names(user), ["iPhone 15", "Tablet"])
})

test("removing the last device takes a code, and turns it off", async () => {
  const { user, setup, token } = await turnOn()
  const id = await idOf(user, "Telefon")
  for (const wrong of [wrongCodeFor(setup), "", null, appCode(setup, -1)]) {
    await assert.rejects(second.remove(user, id, wrong), INVALID)
  }
  await second.remove(user, id, setup.backupCodes[0])
  assert.deepEqual(await second.status(user), { apps: [], backupCodesLeft: 0 })
  assert.ok(await auth.currentUser(token))
  assert.ok(await auth.currentUser(await login(OTHER)))
})

test("a super admin always keeps one device", async () => {
  const { setup, token } = await setUp()
  const admin = (await auth.currentUser(token))!
  const required = code("auth.second_step.required")
  const phone = await idOf(admin, "Telefon")
  await assert.rejects(
    second.remove(admin, phone, setup.backupCodes[0]),
    required
  )
  // Refused before the code is spent.
  assert.equal((await second.status(admin)).backupCodesLeft, 10)

  // Both removed at once: one of the two stays.
  await addDevice(admin, "Tablet", setup.backupCodes[0])
  const tablet = await idOf(admin, "Tablet")
  const results = await Promise.allSettled([
    second.remove(admin, phone, setup.backupCodes[1]),
    second.remove(admin, tablet, setup.backupCodes[2]),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  assert.equal((await names(admin)).length, 1)

  // Someone made a super admin a moment ago, whose page does not know yet.
  const { user, setup: theirs } = await turnOn()
  await db.update(users).set({ platformRole: "super_admin" })
  await assert.rejects(
    second.remove(user, await idOf(user, "Telefon"), theirs.backupCodes[0]),
    required
  )
})

test("nobody touches another person's device or backup codes", async () => {
  const { setup, token } = await setUp()
  const admin = (await auth.currentUser(token))!
  const { user, setup: theirs } = await turnOn()
  await assert.rejects(
    second.remove(user, await idOf(admin, "Telefon"), theirs.backupCodes[0]),
    code("auth.second_step.gone")
  )
  await assert.rejects(
    second.renewBackupCodes(user, setup.backupCodes[0]),
    INVALID
  )
  await second.renewBackupCodes(user, theirs.backupCodes[0])
  assert.equal((await second.status(admin)).backupCodesLeft, 10)
})

test("new backup codes replace the old ones", async () => {
  const { user, setup } = await turnOn()
  await assert.rejects(
    second.renewBackupCodes(user, wrongCodeFor(setup)),
    INVALID
  )
  const codes = await second.renewBackupCodes(user, appCode(setup))
  assert.equal(new Set([...codes, ...setup.backupCodes]).size, 20)
  assert.equal((await second.status(user)).backupCodesLeft, 10)
  const next = await login(OTHER)
  await assert.rejects(second.confirm(next, setup.backupCodes[0]), INVALID)
  assert.ok(await auth.currentUser(await second.confirm(next, codes[0])))
})

test("the owner is told of every change, and of nothing that failed", async () => {
  const { user, setup } = await turnOn()
  await addDevice(user, "Tablet", setup.backupCodes[0])
  await assert.rejects(second.renewBackupCodes(user, "salah"), INVALID)
  const codes = await second.renewBackupCodes(user, appCode(setup))
  await second.remove(user, await idOf(user, "Tablet"), codes[0])
  await second.remove(user, await idOf(user, "Telefon"), codes[1])
  assert.deepEqual(
    mails.map((mail) => mail.subject),
    [
      "Pengesahan dua langkah dihidupkan",
      'Aplikasi pengesah "Tablet" disambungkan',
      "Kod sandaran baharu dibuat",
      'Aplikasi pengesah "Tablet" dibuang',
      "Pengesahan dua langkah dimatikan",
    ]
  )
  const text = JSON.stringify(mails)
  assert.ok(mails.every((mail) => mail.to === OTHER))
  assert.ok(![setup.secret, ...codes].some((secret) => text.includes(secret)))
})

test("changing it asks for the right password, a few times only", async () => {
  await auth.confirmPassword(EMAIL, PASSWORD, IP)
  for (let i = 0; i < 5; i++) {
    await assert.rejects(
      auth.confirmPassword(EMAIL, i ? "salah-sama-sekali" : null, IP),
      code("auth.credentials.invalid")
    )
  }
  await assert.rejects(
    auth.confirmPassword(EMAIL, PASSWORD, IP),
    code("auth.account.locked")
  )
})

test("with an app connected, account changes need its code too", async () => {
  const mine = "angah@example.com"
  const wanted = "angah.baharu@example.com"
  await addUser(mine, null)
  const session = await login(mine)
  const user = (await auth.currentUser(session))!
  const setup = await second.startAdding(user, true)
  const token = await second.turnOn(
    user,
    session,
    input(setup, appCode(setup, -1))
  )
  const newPassword = "kopi-payung-sungai"
  const change = (typed: string) =>
    auth.changePassword(
      user,
      token,
      { password: PASSWORD, newPassword, code: typed },
      IP
    )
  const move = (typed: string) =>
    auth.changeEmail(
      user,
      { email: wanted, password: PASSWORD, code: typed },
      IP
    )

  for (const typed of ["", wrongCodeFor(setup)]) {
    await assert.rejects(change(typed), INVALID)
    await assert.rejects(move(typed), INVALID)
  }
  assert.equal(await move(setup.backupCodes[0]), wanted)
  await assert.rejects(change(setup.backupCodes[0]), INVALID)
  assert.ok(await auth.currentUser(await change(appCode(setup))))
})

test("one unreadable app does not keep its owner from the others", async (t) => {
  t.mock.method(console, "error", () => {})
  const { setup } = await setUp()
  const [app] = await db.select().from(authenticators)
  await db.insert(authenticators).values({
    ...app,
    id: "0-broken",
    name: "Lama",
    sealedSecret: "x",
    createdAt: new Date(0),
  })
  await second.confirm(await login(), appCode(setup))

  // None can be read: say so, instead of calling a right code wrong.
  await db.update(authenticators).set({ sealedSecret: "x" })
  await assert.rejects(
    second.confirm(await login(), appCode(setup, 1)),
    code("auth.second_step.unreadable")
  )
  await second.confirm(await login(), setup.backupCodes[0])
})
