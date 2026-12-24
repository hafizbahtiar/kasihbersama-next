import assert from "node:assert/strict"
import { test } from "node:test"

import { appUrl, deployProblems } from "./env.ts"

test("APP_URL loses its trailing slash and is required in production", () => {
  assert.equal(appUrl({ APP_URL: "https://a.test/" }), "https://a.test")
  assert.equal(appUrl({ NODE_ENV: "development" }), "http://localhost:3000")
  assert.throws(() => appUrl({ NODE_ENV: "production" }))
})

test("a deploy needs a public address and a real sender", () => {
  const good = {
    APP_URL: "https://keluarga.my",
    MAIL_FROM: "Kasih Bersama <no-reply@keluarga.my>",
  }
  assert.deepEqual(deployProblems(good), [])
  for (const APP_URL of [
    undefined,
    "keluarga.my",
    "http://keluarga.my",
    "https://kasihbersama-next.test",
    "https://localhost:3000",
    "https://localhost.",
    "https://127.0.0.1",
    "https://[::1]",
  ]) {
    assert.equal(deployProblems({ ...good, APP_URL }).length, 1, APP_URL)
  }
  for (const MAIL_FROM of [undefined, "Kasih", "x <no-reply@example.com>"]) {
    assert.equal(deployProblems({ ...good, MAIL_FROM }).length, 1, MAIL_FROM)
  }
})
