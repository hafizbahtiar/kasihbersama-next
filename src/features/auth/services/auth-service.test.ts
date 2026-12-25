import assert from "node:assert/strict"
import { scryptSync } from "node:crypto"
import { after, before, beforeEach, test } from "node:test"
import { eq, inArray } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  emailTokens,
  rateLimits,
  sessions,
  sessionTokens,
  userCredentials,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { Mail } from "../../../infrastructure/mail/mailer.ts"
import { D1AuthRepository } from "../repositories/d1-auth-repository.ts"
import { hashToken } from "../lib/token.ts"
import { AuthService } from "./auth-service.ts"

const EMAIL = "siti@example.com"
const PASSWORD = "sepuluh-aksara"
const LEAKED = "pernah-bocor-1"
const IP = "203.0.113.1"
const STRANGER = "198.51.100.7"

let db: Database
let dispose: () => Promise<void>
let auth: AuthService
let mails: Mail[]
let deferred: Promise<void>[]
let sendMail: (mail: Mail) => Promise<void>
let newService: (
  changes?: Partial<ConstructorParameters<typeof AuthService>[0]>
) => AuthService

const settle = async () => {
  await Promise.all(deferred.splice(0))
}
const lastToken = () => mails.at(-1)!.action.url.split("#token=")[1]
const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const times = <T>(count: number, run: () => Promise<T>) =>
  Promise.allSettled(Array.from({ length: count }, run))
const passed = (results: PromiseSettledResult<unknown>[]) =>
  results.filter((result) => result.status === "fulfilled").length

const register = async () => {
  await auth.register(
    { displayName: "Siti", email: " Siti@Example.com ", password: PASSWORD },
    IP
  )
  await settle()
}
const registerVerified = async () => {
  await register()
  await auth.verifyEmail(lastToken(), PASSWORD, IP)
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})

after(() => dispose())

beforeEach(async () => {
  await db.batch([db.delete(users), db.delete(rateLimits)])
  mails = []
  deferred = []
  sendMail = async (mail) => void mails.push(mail)
  newService = (changes) =>
    new AuthService({
      repository: new D1AuthRepository(db),
      limiter: new RateLimiter(db),
      getMailer: () => ({ send: sendMail }),
      confirmSecondStep: async () => {},
      breachedPasswords: { has: async (password) => password === LEAKED },
      appUrl: "https://app.test",
      defer: (work) => deferred.push(work()),
      ...changes,
    })
  auth = newService()
})

test("register, verify, login, logout", async () => {
  await register()
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.credentials.invalid")
  )
  const link = lastToken()
  await auth.verifyEmail(link, PASSWORD, IP)
  await assert.rejects(
    auth.verifyEmail(link, PASSWORD, IP),
    code("auth.token.invalid")
  )

  const session = await auth.login("SITI@example.com", PASSWORD, IP)
  const user = await auth.currentUser(session)
  assert.equal(user?.email, EMAIL)
  assert.equal(user?.displayName, "Siti")
  assert.equal(user?.isSuperAdmin, false)

  await auth.logout(session)
  assert.equal(await auth.currentUser(session), undefined)
  assert.equal((await db.select().from(sessionTokens)).length, 0)
})

test("registering says so when the email could not be sent", async (t) => {
  const log = t.mock.method(console, "error", () => {})
  const input = { displayName: "Siti", email: EMAIL, password: PASSWORD }
  const send = sendMail
  sendMail = async () => {
    throw new Error("Resend answered 500.")
  }
  assert.equal(await auth.register(input, IP), false)
  assert.equal(log.mock.callCount(), 1)

  // The account is kept, and asking again works once mail is back.
  sendMail = send
  await auth.resendVerification(EMAIL, IP)
  await settle()
  await auth.verifyEmail(lastToken(), PASSWORD, IP)
})

test("without a mail account nothing is created or promised", async () => {
  await registerVerified()
  const noMail = newService({
    getMailer: () => {
      throw new Error("Set RESEND_API_KEY.")
    },
  })
  const input = {
    displayName: "Ali",
    email: "ali@example.com",
    password: PASSWORD,
  }
  await assert.rejects(noMail.register(input, IP), /RESEND/)
  assert.equal((await db.select().from(users)).length, 1)
  for (const email of [EMAIL, "tiada@example.com"]) {
    await assert.rejects(noMail.forgotPassword(email, IP), /RESEND/)
  }
  await noMail.login(EMAIL, PASSWORD, IP)
})

test("an older scrypt hash becomes Argon2 at the next login", async () => {
  await registerVerified()
  const salt = Buffer.alloc(16, 7)
  const key = scryptSync(PASSWORD, salt, 32, { N: 1024, r: 8, p: 1 })
  const passwordHash = `scrypt$1024$8$1$${salt.toString("base64")}$${key.toString("base64")}`
  await db.update(userCredentials).set({ passwordHash })
  const stored = async () =>
    (await db.select().from(userCredentials))[0].passwordHash

  await assert.rejects(auth.login(EMAIL, "kata-laluan-salah", IP))
  assert.equal(await stored(), passwordHash)
  const session = await auth.login(EMAIL, PASSWORD, IP)
  assert.equal((await auth.currentUser(session))?.email, EMAIL)
  assert.match(await stored(), /^\$argon2id\$/)
  await auth.login(EMAIL, PASSWORD, IP)
})

test("neither the password nor a token is stored as it is", async () => {
  await registerVerified()
  const session = await auth.login(EMAIL, PASSWORD, IP)
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const stored = JSON.stringify([
    await db.select().from(userCredentials),
    await db.select().from(sessionTokens),
    await db.select().from(emailTokens),
  ])
  for (const secret of [PASSWORD, session, lastToken()]) {
    assert.ok(!stored.includes(secret))
  }
})

test("one email makes one account, even when sent three times at once", async () => {
  const input = { displayName: "Siti", email: EMAIL, password: PASSWORD }
  assert.equal(passed(await times(3, () => auth.register(input, IP))), 3)
  assert.equal((await db.select().from(users)).length, 1)
  assert.equal((await db.select().from(userCredentials)).length, 1)
})

test("registering reveals nothing about who has an account", async () => {
  await registerVerified()
  const [before] = await db.select().from(userCredentials)
  const [taken, free] = [EMAIL, "ali@example.com"]
  const theirs = "penyerang-123"
  const answers = async (email: string) => {
    const seen: unknown[] = []
    const note = async (work: Promise<unknown>) =>
      seen.push(
        await work.catch((e) => {
          assert.ok(e.code)
          return `${e.code} ${e.message}`
        })
      )
    const input = { displayName: "X", email, password: theirs }
    await note(auth.register(input, STRANGER))
    // Logging in with the password just chosen must not tell them apart either,
    // nor must how soon it locks.
    for (let i = 0; i < 6; i++) {
      await note(auth.login(email, theirs, STRANGER))
    }
    for (let i = 0; i < 5; i++) {
      await note(auth.register(input, `198.51.100.${20 + i}`))
    }
    return seen
  }
  // The owner's own registration counted once already.
  await db.delete(rateLimits)
  const seen = await answers(taken)
  assert.deepEqual(seen, await answers(free))
  assert.equal(seen[0], true)
  assert.match(String(seen.at(-1)), /^rate_limit/)

  const told = mails.filter((mail) => mail.subject.includes("sudah mempunyai"))
  assert.equal(told.filter((mail) => mail.to === taken).length, 5)
  assert.ok(told.every((mail) => mail.action.url === "https://app.test/login"))
  assert.deepEqual((await db.select().from(userCredentials))[0], before)
})

test("ending other logins keeps this one, and nobody else's change", async () => {
  await registerVerified()
  const [here, there, old] = [
    await auth.login(EMAIL, PASSWORD, IP),
    await auth.login(EMAIL, PASSWORD, IP),
    await auth.login(EMAIL, PASSWORD, IP),
  ]
  await db
    .update(sessions)
    .set({ expiresAt: new Date(1) })
    .where(
      inArray(
        sessions.id,
        db
          .select({ id: sessionTokens.sessionId })
          .from(sessionTokens)
          .where(eq(sessionTokens.tokenHash, hashToken(old)))
      )
    )
  const [other] = await db
    .insert(users)
    .values({ email: "ali@example.com", displayName: "Ali" })
    .returning()
  await db.insert(sessions).values({
    userId: other.id,
    client: "web",
    expiresAt: new Date(Date.now() + 60_000),
  })

  const user = (await auth.currentUser(here))!
  const { id } = user
  assert.equal(await auth.countOtherSessions(id, here), 1)
  await auth.endOtherSessions(user, here)
  assert.equal(await auth.countOtherSessions(id, here), 0)
  assert.ok(await auth.currentUser(here))
  assert.equal(await auth.currentUser(there), undefined)
  assert.equal(await db.$count(sessions, eq(sessions.userId, other.id)), 1)
})

test("values no form would send are refused", async () => {
  const input = { displayName: "Siti", email: EMAIL, password: PASSWORD }
  for (const bad of [
    { ...input, email: { $ne: "" } as unknown as string },
    { ...input, displayName: " " },
    { ...input, password: "pendek" },
    { ...input, password: "x".repeat(257) },
  ]) {
    await assert.rejects(auth.register(bad, IP), /\S/)
  }
  assert.equal((await db.select().from(users)).length, 0)
})

test("a leaked password is refused, and the reset link survives it", async () => {
  await assert.rejects(
    auth.register({ displayName: "Siti", email: EMAIL, password: LEAKED }, IP),
    code("auth.password.breached")
  )
  await registerVerified()
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const link = lastToken()
  await assert.rejects(
    auth.resetPassword(link, LEAKED, IP),
    code("auth.password.breached")
  )
  await assert.rejects(
    auth.resetPassword(link, EMAIL, IP),
    code("auth.password.weak")
  )
  await auth.resetPassword(link, "kata-baharu-1", IP)
})

test("five wrong passwords stop that network, even all at once", async () => {
  await registerVerified()
  const results = await times(8, () =>
    auth.login(EMAIL, "salah-salah", STRANGER)
  )
  const codes = results.map(
    (result) => result.status === "rejected" && result.reason.code
  )
  assert.equal(codes.filter((c) => c === "auth.credentials.invalid").length, 5)
  assert.equal(codes.filter((c) => c === "auth.account.locked").length, 3)
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, STRANGER),
    code("auth.account.locked")
  )

  // The owner, elsewhere, still gets in.
  await auth.login(EMAIL, PASSWORD, IP)
})

test("a lock runs out, and says nothing about who has an account", async () => {
  await registerVerified()
  for (const email of [EMAIL, "tiada@example.com"]) {
    await times(5, () => auth.login(email, "salah-salah", STRANGER))
    await assert.rejects(
      auth.login(email, "salah-salah", STRANGER),
      code("auth.account.locked")
    )
  }
  await db.update(rateLimits).set({ resetsAt: new Date(1) })
  await auth.login(EMAIL, PASSWORD, STRANGER)
})

test("guesses spread over many networks stop, and a reset link lets the owner in", async () => {
  await registerVerified()
  await db.insert(rateLimits).values({
    key: `password:${hashToken(EMAIL)}:all`,
    count: 50,
    resetsAt: new Date(Date.now() + 60_000),
  })
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.account.locked")
  )
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  await auth.resetPassword(lastToken(), "kata-baharu-1", IP)
  await auth.login(EMAIL, "kata-baharu-1", IP)
})

test("changing IPv6 address does not avoid the limit", async () => {
  const results: PromiseSettledResult<unknown>[] = []
  for (let i = 1; i <= 25; i++) {
    results.push(
      ...(await times(1, () =>
        auth.forgotPassword(`a${i}@example.com`, `2001:db8:0:${i}::1`)
      ))
    )
  }
  assert.equal(passed(results), 20)
})

test("registering someone else's email does not get their account", async () => {
  const attackerPassword = "penyerang-123"
  await auth.register(
    { displayName: "X", email: EMAIL, password: attackerPassword },
    STRANGER
  )
  await settle()
  // The owner presses the link, but cannot know the attacker's password.
  await assert.rejects(
    auth.verifyEmail(lastToken(), PASSWORD, IP),
    code("auth.credentials.invalid")
  )
  await assert.rejects(
    auth.login(EMAIL, attackerPassword, STRANGER),
    code("auth.credentials.invalid")
  )
  // Choosing a password through their inbox gives the owner the account.
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  await auth.resetPassword(lastToken(), PASSWORD, IP)
  await auth.login(EMAIL, PASSWORD, IP)
  await assert.rejects(
    auth.login(EMAIL, attackerPassword, STRANGER),
    code("auth.credentials.invalid")
  )
})

test("a stranger's requests leave the owner's reset link working", async () => {
  await registerVerified()
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const mine = lastToken()
  await times(8, () => auth.forgotPassword(EMAIL, STRANGER))
  await settle()
  const newest = lastToken()
  assert.notEqual(newest, mine)
  await auth.resetPassword(mine, "kata-baharu-1", IP)
  // Using one ends the others.
  await assert.rejects(
    auth.resetPassword(newest, "kata-baharu-2", IP),
    code("auth.token.invalid")
  )
})

test("a reset link works once and signs everyone out", async () => {
  await registerVerified()
  const session = await auth.login(EMAIL, PASSWORD, IP)
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const link = lastToken()
  assert.equal(
    passed(await times(3, () => auth.resetPassword(link, "kata-baharu-1", IP))),
    1
  )
  assert.equal(await auth.currentUser(session), undefined)
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.credentials.invalid")
  )
  await auth.login(EMAIL, "kata-baharu-1", IP)
})

test("a link for one purpose, or one that expired, does nothing", async () => {
  await register()
  const verifyLink = lastToken()
  await assert.rejects(
    auth.resetPassword(verifyLink, "kata-baharu-1", IP),
    code("auth.token.invalid")
  )
  await db.update(emailTokens).set({ expiresAt: new Date(1) })
  await assert.rejects(
    auth.verifyEmail(verifyLink, PASSWORD, IP),
    code("auth.token.invalid")
  )
})

test("a password changed during login starts no session", async () => {
  await registerVerified()
  const repository = new D1AuthRepository(db)
  const account = await repository.findAccount(EMAIL)
  const isCreated = await repository.createSession({
    tokenHash: "x",
    userId: account!.id,
    passwordHash: "an older hash",
    expiresAt: new Date(Date.now() + 1000),
  })
  assert.equal(isCreated, false)
})

test("a phone's access token does not work as a browser cookie", async () => {
  await registerVerified()
  const session = await auth.login(EMAIL, PASSWORD, IP)
  await db.update(sessionTokens).set({ kind: "access" })
  assert.equal(await auth.currentUser(session), undefined)
})

test("forgot password says nothing about unknown emails, and sends five an hour", async () => {
  await auth.forgotPassword("tiada@example.com", IP)
  await settle()
  assert.equal(mails.length, 0)

  await registerVerified()
  mails = []
  await times(8, () => auth.forgotPassword(EMAIL, IP))
  await settle()
  assert.equal(mails.length, 5)
})

test("a seeded super admin has no password until they choose one", async () => {
  await db.insert(users).values({
    email: EMAIL,
    displayName: "Siti",
    platformRole: "super_admin",
  })
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.credentials.invalid")
  )
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  await auth.resetPassword(lastToken(), PASSWORD, IP)
  // Signed in only after the second step: see second-step-service.test.ts.
  const session = await auth.login(EMAIL, PASSWORD, IP)
  assert.equal(await auth.currentUser(session), undefined)
})

test("suspended people and expired sessions are signed out", async () => {
  await registerVerified()
  const session = await auth.login(EMAIL, PASSWORD, IP)
  await db
    .update(users)
    .set({ status: "suspended" })
    .where(eq(users.email, EMAIL))
  assert.equal(await auth.currentUser(session), undefined)
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.account.suspended")
  )
  // Lifting the suspension does not bring the old login back.
  await db.update(users).set({ status: "active" })
  assert.equal(await auth.currentUser(session), undefined)
  const later = await auth.login(EMAIL, PASSWORD, IP)
  await db.update(sessions).set({ expiresAt: new Date(1) })
  assert.equal(await auth.currentUser(later), undefined)
})

test("a suspension ends the links sent before it, and starts no session", async () => {
  await registerVerified()
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const reset = lastToken()
  const repository = new D1AuthRepository(db)
  const { id, passwordHash } = (await repository.findAccount(EMAIL))!
  await db.update(users).set({ status: "suspended" })
  assert.equal(await db.$count(emailTokens), 0)
  assert.equal(
    await repository.createSession({
      tokenHash: "x",
      userId: id,
      passwordHash: passwordHash!,
      expiresAt: new Date(Date.now() + 60_000),
    }),
    false
  )
  // Nor one that slipped in during it.
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  await assert.rejects(
    auth.resetPassword(lastToken(), "payung-merah-besar", IP),
    code("auth.token.invalid")
  )
  await db.update(users).set({ status: "active" })
  await assert.rejects(
    auth.resetPassword(reset, "payung-merah-besar", IP),
    code("auth.token.invalid")
  )
})

test("a change that comes too late undoes nothing", async () => {
  const { session, user } = await signIn()
  const other = await auth.login(EMAIL, PASSWORD, STRANGER)
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const repository = new D1AuthRepository(db)
  assert.equal(
    await repository.changePassword({
      userId: user.id,
      oldHash: "not-any-more",
      newHash: "x",
      sessionTokenHash: hashToken(session),
      newSessionTokenHash: "y",
    }),
    false
  )
  assert.ok(await auth.currentUser(session))
  assert.ok(await auth.currentUser(other))

  await repository.saveEmailToken({
    tokenHash: "change",
    userId: user.id,
    purpose: "change_email",
    expiresAt: new Date(Date.now() + 60_000),
    newEmail: "ali@example.com",
  })
  await db
    .insert(users)
    .values({ email: "ali@example.com", displayName: "Ali" })
  assert.equal(await repository.changeEmail("change"), false)
  await auth.resetPassword(lastToken(), "payung-merah-besar", IP)
})

test("trying reset links is limited by network", async () => {
  const attempt = (ip: string) => auth.resetPassword("x".repeat(43), "y", ip)
  for (let count = 0; count < 30; count++) {
    await assert.rejects(attempt(IP), code("auth.token.invalid"))
  }
  await assert.rejects(attempt(IP), code("rate_limit.exceeded"))
  await assert.rejects(attempt(STRANGER), code("auth.token.invalid"))
})

const NEW_EMAIL = "siti.baharu@example.com"
const signIn = async () => {
  await registerVerified()
  const session = await auth.login(EMAIL, PASSWORD, IP)
  return { session, user: (await auth.currentUser(session))! }
}
const linkTo = (address: string) =>
  mails
    .findLast(({ to, action }) => to === address && action.url.includes("#"))
    ?.action.url.split("#token=")[1]

test("changing the password ends every other way in", async () => {
  const { session, user } = await signIn()
  const other = await auth.login(EMAIL, PASSWORD, STRANGER)
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const reset = lastToken()
  const change = (password: string, newPassword: string) =>
    auth.changePassword(user, session, { password, newPassword, code: "" }, IP)

  await assert.rejects(
    change("salah-sekali", "kopi-payung-sungai"),
    code("auth.credentials.invalid")
  )
  await assert.rejects(change(PASSWORD, PASSWORD), code("auth.password.same"))
  await assert.rejects(change(PASSWORD, LEAKED), code("auth.password.breached"))
  await assert.rejects(change(PASSWORD, "pendek"), code("auth.password.weak"))
  assert.ok(await auth.currentUser(other))

  const fresh = await change(PASSWORD, "kopi-payung-sungai")
  await settle()
  assert.equal((await auth.currentUser(fresh))?.email, EMAIL)
  // The old cookie too, in case it was copied.
  for (const token of [session, other]) {
    assert.equal(await auth.currentUser(token), undefined)
  }
  await assert.rejects(
    auth.resetPassword(reset, "payung-merah-besar", IP),
    code("auth.token.invalid")
  )
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.credentials.invalid")
  )
  await auth.login(EMAIL, "kopi-payung-sungai", IP)
  assert.equal(mails.at(-1)?.to, EMAIL)
  assert.match(mails.at(-1)!.subject, /ditukar/)
})

test("the email changes only once its inbox and the password agree", async () => {
  const { session, user } = await signIn()
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const oldReset = lastToken()
  const ask = (password: string, email = NEW_EMAIL) =>
    auth.changeEmail(user, { email, password, code: "" }, IP)

  await assert.rejects(ask("salah-sekali"), code("auth.credentials.invalid"))
  await assert.rejects(ask(PASSWORD, EMAIL), code("auth.email.same"))
  assert.equal(await ask(PASSWORD, " Siti.Baharu@Example.com "), NEW_EMAIL)
  await settle()
  assert.equal((await auth.currentUser(session))?.email, EMAIL)
  // The current inbox hears of it before anything changes.
  assert.ok(
    mails.some(
      ({ to, subject }) => to === EMAIL && /diminta|meminta/.test(subject)
    )
  )

  const link = linkTo(NEW_EMAIL)!
  // Whoever owns that inbox did not ask for it, and does not know the password.
  await assert.rejects(
    auth.confirmEmail(link, "bukan-akaun-saya", STRANGER),
    code("auth.credentials.invalid")
  )
  // One kind of link is no good as another.
  await assert.rejects(
    auth.resetPassword(link, "payung-merah-besar", IP),
    code("auth.token.invalid")
  )
  await auth.confirmEmail(link, PASSWORD, STRANGER)
  await settle()
  assert.equal((await auth.currentUser(session))?.email, NEW_EMAIL)
  await assert.rejects(
    auth.confirmEmail(link, PASSWORD, IP),
    code("auth.token.invalid")
  )
  // The old inbox is told, and its links no longer open the account.
  assert.equal(mails.at(-1)?.to, EMAIL)
  await assert.rejects(
    auth.resetPassword(oldReset, "payung-merah-besar", IP),
    code("auth.token.invalid")
  )
  await auth.login(NEW_EMAIL, PASSWORD, IP)
  await assert.rejects(
    auth.login(EMAIL, PASSWORD, IP),
    code("auth.credentials.invalid")
  )
})

test("an email that has an account cannot be taken, and is not revealed", async () => {
  const { session, user } = await signIn()
  const register = (email: string) =>
    auth.register({ displayName: "Along", email, password: PASSWORD }, IP)
  const ask = (email: string) =>
    auth.changeEmail(user, { email, password: PASSWORD, code: "" }, IP)

  await register("along@example.com")
  assert.equal(await ask("along@example.com"), "along@example.com")
  assert.match(
    mails.findLast(({ to }) => to === "along@example.com")!.subject,
    /sudah mempunyai akaun/
  )
  assert.equal(
    (await db.select().from(emailTokens)).filter((t) => t.newEmail).length,
    0
  )

  // Taken between asking and confirming.
  await ask(NEW_EMAIL)
  const link = linkTo(NEW_EMAIL)!
  await register(NEW_EMAIL)
  await assert.rejects(
    auth.confirmEmail(link, PASSWORD, IP),
    code("auth.token.invalid")
  )
  assert.equal((await auth.currentUser(session))?.email, EMAIL)
})

test("a new password stops an email change that someone else asked for", async () => {
  const { user } = await signIn()
  const ask = () =>
    auth.changeEmail(
      user,
      { email: NEW_EMAIL, password: PASSWORD, code: "" },
      STRANGER
    )
  await ask()
  await settle()
  const link = linkTo(NEW_EMAIL)!
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  await auth.resetPassword(linkTo(EMAIL)!, "payung-merah-besar", IP)
  await assert.rejects(
    auth.confirmEmail(link, "payung-merah-besar", STRANGER),
    code("auth.token.invalid")
  )
})

test("one inbox cannot be flooded with change requests", async () => {
  const { user } = await signIn()
  const results = await times(8, () =>
    auth.changeEmail(
      user,
      { email: NEW_EMAIL, password: PASSWORD, code: "" },
      IP
    )
  )
  assert.ok(passed(results) <= 5)
})

test("one inbox written many ways cannot get round the limits", async () => {
  for (const email of [
    "a<siti@example.com>",
    "a,siti@example.com",
    '"a"siti@example.com',
    "si\u200bti@example.com",
    "siti@example.com>",
  ]) {
    await assert.rejects(
      auth.register({ displayName: "Siti", email, password: PASSWORD }, IP),
      code("auth.email.invalid"),
      email
    )
  }
  assert.equal(mails.length, 0)
})

test("registering again before confirming sends the link again", async () => {
  await register()
  await register()
  assert.equal(mails.length, 2)
  await auth.verifyEmail(lastToken(), PASSWORD, IP)
  await auth.login(EMAIL, PASSWORD, IP)
})

test("a reset follows the same password rules, and the owner is told", async () => {
  await auth.register(
    { displayName: "Kamariah Zainuddin", email: EMAIL, password: PASSWORD },
    IP
  )
  await auth.verifyEmail(lastToken(), PASSWORD, IP)
  await auth.forgotPassword(EMAIL, IP)
  await settle()
  const link = lastToken()
  await assert.rejects(
    auth.resetPassword(link, "kamariahzainuddin1", IP),
    code("auth.password.weak")
  )
  const before = mails.length
  await auth.resetPassword(link, "kata-baharu-1", IP)
  await settle()
  assert.equal(mails.length, before + 1)
  assert.equal(mails.at(-1)!.to, EMAIL)
  assert.match(mails.at(-1)!.subject, /Kata laluan anda ditukar/)
})
