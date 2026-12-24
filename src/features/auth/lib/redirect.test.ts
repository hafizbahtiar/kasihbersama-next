import assert from "node:assert/strict"
import { test } from "node:test"

import { loginPath, pathAfterLogin } from "./redirect.ts"

const after = (next: string) =>
  pathAfterLogin(`?next=${encodeURIComponent(next)}`)

test("returns to the page that asked for login", () => {
  const search = new URL(loginPath("/tasks?tab=mine"), "http://x").search
  assert.equal(pathAfterLogin(search), "/tasks?tab=mine")
  assert.equal(pathAfterLogin(""), "/home")
})

test("never leaves the site", () => {
  for (const next of [
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/.//evil.com",
    "javascript:alert(1)",
    "//",
  ]) {
    assert.equal(after(next), "/home", next)
  }
})
