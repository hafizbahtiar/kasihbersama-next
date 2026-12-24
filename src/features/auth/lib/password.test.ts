import assert from "node:assert/strict"
import { scryptSync } from "node:crypto"
import { test } from "node:test"

import { hashPassword, isOutdated, verifyPassword } from "./password.ts"

test("a password is kept as Argon2id, in the standard form", async () => {
  const encoded = await hashPassword("kuda-hijau-73")
  assert.match(
    encoded,
    /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[^$=]{22}\$[^$=]{43}$/
  )
  assert.equal(await verifyPassword("kuda-hijau-73", encoded), true)
  assert.equal(await verifyPassword("kuda-hijau-74", encoded), false)
  assert.notEqual(await hashPassword("kuda-hijau-73"), encoded)
  assert.equal(isOutdated(encoded), false)

  // Made by OpenSSL, so the hashes are not tied to this library.
  const reference =
    "$argon2id$v=19$m=19456,t=2,p=1$BwcHBwcHBwcHBwcHBwcHBw$lBXYHU0x5tDC/p6TC17NeQn3yFREwqkAm9Aw7u73hNk"
  assert.equal(await verifyPassword("kuda-hijau-73", reference), true)
})

test("an older scrypt hash still opens, and is marked for replacing", async () => {
  const salt = Buffer.alloc(16, 7)
  const key = scryptSync("kuda-hijau-73", salt, 32, { N: 1024, r: 8, p: 1 })
  const old = `scrypt$1024$8$1$${salt.toString("base64")}$${key.toString("base64")}`
  assert.equal(await verifyPassword("kuda-hijau-73", old), true)
  assert.equal(await verifyPassword("salah", old), false)
  assert.equal(isOutdated(old), true)
})
