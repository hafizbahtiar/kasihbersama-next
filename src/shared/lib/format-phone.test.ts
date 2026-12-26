import assert from "node:assert/strict"
import { test } from "node:test"

import { cleanPhone, formatPhone } from "./format-phone.ts"

test("each kind of number is written its own way", () => {
  for (const [typed, shown] of [
    ["0123456789", "012-345 6789"],
    ["01112345678", "011-1234 5678"],
    ["0312345678", "03-1234 5678"],
    ["041234567", "04-123 4567"],
    ["082123456", "082-123 456"],
    ["+60123456789", "+60 12-345 6789"],
    ["+60312345678", "+60 3-1234 5678"],
    ["+6580000001", "+6580000001"],
    ["1300881234", "1300881234"],
    ["", ""],
  ]) {
    assert.equal(formatPhone(typed), shown)
    assert.equal(formatPhone(shown), shown)
  }
})

test("typed digit by digit, no digit is lost and no mark waits at the end", () => {
  for (const whole of ["01112345678", "+60123456789", "+6580000001"]) {
    let text = ""
    for (const [index, key] of [...whole].entries()) {
      text = formatPhone(text + key)
      assert.equal(text.replace(/[ -]/g, ""), whole.slice(0, index + 1))
      assert.match(text, /[\d+]$/)
    }
  }
  assert.equal(formatPhone("012abc345"), "012-345")
})

test("the same number is kept one way, however it was written", () => {
  for (const typed of [
    "012-345 6789",
    "+60 12-345 6789",
    "60123456789",
    "+60 (0)12 345 6789",
  ]) {
    assert.equal(cleanPhone(typed), "0123456789")
  }
  assert.equal(cleanPhone("+65 8000 0001"), "+6580000001")
})
