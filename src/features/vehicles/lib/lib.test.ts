import assert from "node:assert/strict"
import { test } from "node:test"

import { formatPlate } from "./plate.ts"

test("a plate is always written the same way", () => {
  const cases = {
    "wxy 1234": "WXY 1234",
    wxy1234: "WXY 1234",
    " WXY-1234 ": "WXY 1234",
    w1234a: "W 1234 A",
    "QAA 1234 B": "QAA 1234 B",
    "putrajaya 88": "PUTRAJAYA 88",
    "1m4u  88": "1M4U 88",
    "12-34-DC": "12-34-DC",
  }
  for (const [typed, expected] of Object.entries(cases)) {
    assert.equal(formatPlate(typed), expected)
    assert.equal(formatPlate(expected), expected)
  }
})
