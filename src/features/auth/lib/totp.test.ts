import assert from "node:assert/strict"
import { test } from "node:test"

import { codeAt, matchStep, stepAt, toBase32 } from "./totp.ts"

// The examples published with the standard, RFC 6238 appendix B.
const SECRET = Buffer.from("12345678901234567890")

test("codes match the published examples", () => {
  for (const [seconds, code] of [
    [59, "287082"],
    [1111111109, "081804"],
    [1234567890, "005924"],
    [20000000000, "353130"],
  ] as const) {
    assert.equal(codeAt(SECRET, stepAt(seconds * 1000)), code)
  }
  assert.equal(toBase32(SECRET), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
})

test("a code works one step early or late, and no further", () => {
  const time = 1_234_567_890_000
  const code = codeAt(SECRET, stepAt(time))
  for (const seconds of [-30, 0, 30]) {
    assert.equal(matchStep(SECRET, code, time + seconds * 1000), stepAt(time))
  }
  for (const seconds of [-60, 60]) {
    assert.equal(matchStep(SECRET, code, time + seconds * 1000), undefined)
  }
})
