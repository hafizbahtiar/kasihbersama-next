import assert from "node:assert/strict"
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
  type KeyObject,
} from "node:crypto"
import { after, before, beforeEach, test } from "node:test"

import { isoCBOR } from "@simplewebauthn/server/helpers"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  emailTokens,
  loginChallenges,
  passkeys,
  rateLimits,
  userCredentials,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { Mail } from "../../../infrastructure/mail/mailer.ts"
import { hashToken } from "../lib/token.ts"
import { D1AuthRepository } from "../repositories/d1-auth-repository.ts"
import { D1PasskeyRepository } from "../repositories/d1-passkey-repository.ts"
import type { AuthUser } from "../types/auth.ts"
import { passkeyName } from "../lib/passkey-name.ts"
import { MAX_PASSKEYS } from "../types/passkey.ts"
import { PasskeyService } from "./passkey-service.ts"

const ORIGIN = "https://app.test"
const IP = "203.0.113.1"

let db: Database
let dispose: () => Promise<void>
let service: PasskeyService
let repository: D1AuthRepository
let mails: Mail[]
let siti: AuthUser
let along: AuthUser

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const INVALID = code("auth.passkey.invalid")
const base64url = (bytes: Uint8Array | string) =>
  Buffer.from(bytes).toString("base64url")
const sha256 = (data: Uint8Array | string) =>
  createHash("sha256").update(data).digest()

type Lie = {
  origin?: string
  rpId?: string
  /** User present and verified are 1 and 4. */
  flags?: number
  signCount?: number
}

/** What a phone does, without the phone. */
class Device {
  readonly id = randomBytes(16)
  signCount = 0
  private readonly key: KeyObject
  private readonly publicKey: Uint8Array

  constructor() {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" })
    this.key = pair.privateKey
    const { x, y } = pair.publicKey.export({ format: "jwk" })
    this.publicKey = isoCBOR.encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, new Uint8Array(Buffer.from(x!, "base64url"))],
        [-3, new Uint8Array(Buffer.from(y!, "base64url"))],
      ])
    )
  }

  create(challenge: string, lie: Lie = {}) {
    const authData = Buffer.concat([
      this.head({ flags: 0x45, ...lie }),
      Buffer.alloc(16),
      Buffer.from([0, this.id.length]),
      this.id,
      this.publicKey,
    ])
    return {
      ...this.named(),
      response: {
        clientDataJSON: client("webauthn.create", challenge, lie),
        attestationObject: base64url(
          isoCBOR.encode(
            new Map<string, unknown>([
              ["fmt", "none"],
              ["attStmt", new Map()],
              ["authData", new Uint8Array(authData)],
            ]) as Parameters<typeof isoCBOR.encode>[0]
          )
        ),
        transports: ["internal"],
      },
    }
  }

  get(challenge: string, lie: Lie = {}) {
    const authData = this.head({ flags: 0x05, ...lie })
    const clientDataJSON = client("webauthn.get", challenge, lie)
    const signed = Buffer.concat([
      authData,
      sha256(Buffer.from(clientDataJSON, "base64url")),
    ])
    return {
      ...this.named(),
      response: {
        clientDataJSON,
        authenticatorData: base64url(authData),
        signature: base64url(sign("sha256", signed, this.key)),
      },
    }
  }

  private named() {
    return {
      id: base64url(this.id),
      rawId: base64url(this.id),
      type: "public-key",
      clientExtensionResults: {},
    }
  }

  private head({ rpId = "app.test", flags = 0, signCount }: Lie) {
    const count = Buffer.alloc(4)
    count.writeUInt32BE(signCount ?? this.signCount)
    return Buffer.concat([sha256(rpId), Buffer.from([flags]), count])
  }
}

const client = (type: string, challenge: string, { origin = ORIGIN }: Lie) =>
  base64url(JSON.stringify({ type, challenge, origin, crossOrigin: false }))

const addUser = async (email: string, role: "super_admin" | null = null) => {
  const [{ id }] = await db
    .insert(users)
    .values({
      email,
      displayName: "Siti",
      platformRole: role,
      emailVerifiedAt: new Date(),
    })
    .returning({ id: users.id })
  return {
    id,
    email,
    displayName: "Siti",
    avatarId: null,
    isSuperAdmin: role !== null,
  }
}
const MAC = { device: "Mac", browser: "Chrome" }
const add = async (user = siti, device = new Device()) => {
  const { challenge } = await service.startAdding(user)
  await service.finishAdding(user, MAC, device.create(challenge))
  return device
}
const login = async (device: Device, lie?: Lie) => {
  const { challenge } = await service.startLogin(IP)
  return service.finishLogin(device.get(challenge, lie), IP)
}
const userOf = (token: string) => repository.findSessionUser(hashToken(token))

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.batch([
    db.delete(users),
    db.delete(rateLimits),
    db.delete(loginChallenges),
  ])
  mails = []
  repository = new D1AuthRepository(db)
  service = new PasskeyService({
    repository: new D1PasskeyRepository(db),
    limiter: new RateLimiter(db),
    getMailer: () => ({
      send: async (mail) => {
        mails.push(mail)
      },
    }),
    appUrl: ORIGIN,
    defer: (work) => void work(),
  })
  siti = await addUser("siti@example.com")
  along = await addUser("along@example.com")
})

test("a passkey signs its owner in, and the owner is told it was added", async () => {
  const device = await add()
  const token = await login(device)
  assert.equal((await userOf(token))?.id, siti.id)
  assert.match(mails[0].subject, /Passkey "Chrome di Mac" ditambah/)
  const [listed] = await service.list(siti)
  assert.ok(listed.lastUsedAt)
  assert.ok(!("publicKey" in listed))
})

test("a super admin still owes the second step", async () => {
  const admin = await addUser("admin@example.com", "super_admin")
  const token = await login(await add(admin))
  assert.equal(await userOf(token), undefined)
})

test("a response works once, and only for the challenge we gave", async () => {
  const device = await add()
  const { challenge } = await service.startLogin(IP)
  const response = device.get(challenge)
  const results = await Promise.allSettled(
    Array.from({ length: 4 }, () => service.finishLogin(response, IP))
  )
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1)
  await assert.rejects(
    service.finishLogin(device.get(base64url("made-up")), IP),
    INVALID
  )
})

test("an expired challenge is refused", async () => {
  const device = await add()
  const { challenge } = await service.startLogin(IP)
  await db.update(loginChallenges).set({ expiresAt: new Date(Date.now() - 1) })
  await assert.rejects(service.finishLogin(device.get(challenge), IP), INVALID)
})

test("another site, a mere touch and a forged signature are refused", async () => {
  const device = await add()
  await assert.rejects(
    login(device, { origin: "https://app.test.evil" }),
    INVALID
  )
  await assert.rejects(login(device, { rpId: "evil.test" }), INVALID)
  await assert.rejects(login(device, { flags: 0x01 }), INVALID)

  const thief = new Device()
  const { challenge } = await service.startLogin(IP)
  const forged = { ...thief.get(challenge), id: base64url(device.id) }
  await assert.rejects(
    service.finishLogin({ ...forged, rawId: forged.id }, IP),
    INVALID
  )
  for (const junk of [undefined, null, "x", {}, { id: {} }, { id: "x" }]) {
    await assert.rejects(service.finishLogin(junk, IP), INVALID)
  }
})

test("a copied passkey, whose counter goes back, is refused", async () => {
  const device = await add()
  await login(device, { signCount: 5 })
  await assert.rejects(login(device, { signCount: 5 }), INVALID)
  await login(device, { signCount: 6 })
})

test("a challenge for one person or purpose does not serve another", async () => {
  const { challenge } = await service.startAdding(siti)
  await assert.rejects(
    service.finishAdding(along, MAC, new Device().create(challenge)),
    INVALID
  )
  const device = await add()
  const adding = await service.startAdding(siti)
  await assert.rejects(
    service.finishLogin(device.get(adding.challenge), IP),
    INVALID
  )
  // Signing in proves no password, so its challenge must not add a passkey.
  const entry = await service.startLogin(IP)
  await assert.rejects(
    service.finishAdding(siti, MAC, new Device().create(entry.challenge)),
    INVALID
  )
})

test("nobody takes over or removes another person's passkey", async () => {
  const device = await add()
  await assert.rejects(add(along, device), code("auth.passkey.limit"))
  await assert.rejects(
    service.remove(along, base64url(device.id)),
    code("auth.passkey.gone")
  )
  await service.remove(siti, base64url(device.id))
  await assert.rejects(login(device), INVALID)
  assert.match(mails.at(-1)!.subject, /dibuang/)
})

test("suspended and unverified accounts stay out", async () => {
  const device = await add()
  await db
    .update(users)
    .set({ status: "suspended" })
    .where(eq(users.id, siti.id))
  await assert.rejects(login(device), code("auth.account.suspended"))
  await db
    .update(users)
    .set({ status: "active", emailVerifiedAt: null })
    .where(eq(users.id, siti.id))
  await assert.rejects(login(device), INVALID)
})

test("no more than allowed, also when all are added at once", async () => {
  for (let count = 0; count < MAX_PASSKEYS - 1; count++) {
    await add()
  }
  const started = await Promise.all(
    Array.from({ length: 3 }, () => service.startAdding(siti))
  )
  const results = await Promise.allSettled(
    started.map(({ challenge }) =>
      service.finishAdding(siti, MAC, new Device().create(challenge))
    )
  )
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1)
})

test("the name says what keeps the passkey, and where", () => {
  const name = (change: object) =>
    passkeyName({
      aaguid: "00000000-0000-0000-0000-000000000000",
      transports: ["internal"],
      isElsewhere: false,
      ...MAC,
      ...change,
    })
  const apple = "fbfc3007-154e-4ecc-8c0b-6e020557d7bd"
  const google = "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4"
  const elsewhere = { isElsewhere: true, transports: ["hybrid", "internal"] }
  assert.equal(name({}), "Chrome di Mac")
  assert.equal(name({ aaguid: apple }), "Apple Passwords (Mac)")
  assert.equal(
    name({ aaguid: google, device: "Pixel 8" }),
    "Google Password Manager (Pixel 8)"
  )
  assert.equal(
    name({ aaguid: apple, ...elsewhere }),
    "Apple Passwords (telefon lain)"
  )
  assert.equal(name(elsewhere), "Telefon lain")
  assert.equal(
    name({ isElsewhere: true, transports: ["usb", "nfc"] }),
    "Kunci keselamatan"
  )
  assert.equal(
    name({ aaguid: "08987058-cadc-4b81-b6e1-30de50dcbe96" }),
    "Windows Hello"
  )
})

test("what the browser says about itself is checked and cut", async () => {
  const from = { device: "x".repeat(40), browser: "y".repeat(40) }
  const { challenge } = await service.startAdding(siti)
  const response = new Device().create(challenge)
  for (const bad of [
    null,
    {},
    { ...MAC, device: "" },
    { ...MAC, browser: 1 },
  ]) {
    await assert.rejects(service.finishAdding(siti, bad, response))
  }
  const name = await service.finishAdding(siti, from, response)
  assert.equal(name.length, 40)
})

test("a name is made different by itself, and only the owner changes it", async () => {
  await add()
  await add()
  const [first, second] = await service.list(siti)
  assert.deepEqual(
    [first.name, second.name],
    ["Chrome di Mac", "Chrome di Mac 2"]
  )
  await service.rename(siti, first.id, " Mac  kerja ")
  await assert.rejects(
    service.rename(along, first.id, "Dicuri"),
    code("auth.passkey.gone")
  )
  await assert.rejects(service.rename(siti, first.id, ""))
  assert.equal((await service.list(siti))[0].name, "Mac kerja")
})

test("a session suspended or unconfirmed meanwhile does not start", async () => {
  const device = await add()
  const passkey = (await new D1PasskeyRepository(db).find(
    base64url(device.id)
  ))!
  const start = () =>
    new D1PasskeyRepository(db).createSession(passkey, {
      tokenHash: "x",
      userId: siti.id,
      newSignCount: 0,
      expiresAt: new Date(Date.now() + 60_000),
    })
  await db.update(users).set({ status: "suspended" })
  assert.equal(await start(), false)
  await db.update(users).set({ status: "active", emailVerifiedAt: null })
  assert.equal(await start(), false)
  await db.update(users).set({ emailVerifiedAt: new Date() })
  assert.equal(await start(), true)
})

test("resetting the password removes passkeys someone else may have added", async () => {
  const device = await add()
  const others = await add(along)
  await db
    .insert(userCredentials)
    .values({ userId: siti.id, passwordHash: "x" })
  await db.insert(emailTokens).values({
    tokenHash: "link",
    userId: siti.id,
    purpose: "reset_password",
    expiresAt: new Date(Date.now() + 60_000),
  })
  assert.equal(await repository.resetPassword("not-a-link", "y"), false)
  assert.equal(await db.$count(passkeys), 2)
  assert.equal(await repository.resetPassword("link", "y"), true)
  await assert.rejects(login(device), INVALID)
  await login(others)
})

test("tries from one network are limited", async () => {
  for (let count = 0; count < 60; count++) {
    await service.startLogin(IP)
  }
  await assert.rejects(service.startLogin(IP), code("rate_limit.exceeded"))
  await service.startLogin("198.51.100.7")
})
