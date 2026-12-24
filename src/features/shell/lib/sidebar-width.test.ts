import assert from "node:assert/strict"
import { test } from "node:test"

import { parseSidebarWidth } from "./sidebar-width.ts"

test("only a width within the limits is taken from the cookie", () => {
  assert.equal(parseSidebarWidth("300"), 300)
  for (const bad of [undefined, "", "abc", "0", "-5", "9999", "Infinity"]) {
    assert.equal(parseSidebarWidth(bad), 256, bad)
  }
})
