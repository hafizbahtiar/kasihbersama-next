import assert from "node:assert/strict"
import { test } from "node:test"
import { inspect } from "node:util"
import { DrizzleQueryError } from "drizzle-orm"

import { toActionResult } from "./action-result.ts"

test("a failed query is logged without its values", async (t) => {
  const log = t.mock.method(console, "error", () => {})
  await toActionResult(async () => {
    throw new DrizzleQueryError(
      "insert into t values (?)",
      ["RAHSIA"],
      new Error("D1_ERROR: constraint failed")
    )
  })
  const written = inspect(log.mock.calls[0].arguments, { depth: 9 })
  assert.ok(!written.includes("RAHSIA"))
  assert.match(written, /insert into t/)
  assert.match(written, /constraint failed/)
})
