import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { test } from "node:test"

import { BreachedPasswords } from "./breached-passwords.ts"

const hash = createHash("sha1").update("bocor").digest("hex").toUpperCase()

test("finds a leaked password while sending only five characters", async (t) => {
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(`${"0".repeat(35)}:3\r\n${hash.slice(5)}:9`)
  )
  assert.equal(await new BreachedPasswords().has("bocor"), true)
  const [url] = request.mock.calls[0].arguments as unknown as [string]
  assert.equal(new URL(url).pathname, `/range/${hash.slice(0, 5)}`)
})

test("padding and outages count as not leaked", async (t) => {
  t.mock.method(console, "error", () => {})
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(`${hash.slice(5)}:0`)
  )
  assert.equal(await new BreachedPasswords().has("bocor"), false)
  request.mock.mockImplementation(async () => {
    throw new Error("offline")
  })
  assert.equal(await new BreachedPasswords().has("bocor"), false)
})
