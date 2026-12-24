import assert from "node:assert/strict"
import { test } from "node:test"

import { parseDisplayName, parseNewPassword } from "./validation.ts"

test("real names pass, tidied", () => {
  for (const name of [
    "Siti",
    "Nur 'Aisyah binti Abdul-Rahman",
    "Raj a/l Kumar",
    "陳美玲",
    "முத்து",
    "Adminah",
    "Kasih",
    "José",
  ]) {
    assert.equal(parseDisplayName(name), name)
  }
  assert.equal(parseDisplayName("  Siti \n Aminah "), "Siti Aminah")
})

test("names that hide or pretend are refused", () => {
  for (const name of [
    "",
    "123",
    "\u200b\u200b",
    "\u3164",
    "Si\u200bti",
    "\u202enimda",
    "a\0b",
    "Pentadbir Kasih Bersama",
    "KASIH-BERSAMA",
    "Ｋａｓｉｈ Ｂｅｒｓａｍａ",
    "Admin",
    "Sokongan Pelanggan",
    // A Cyrillic "а" among Latin letters.
    "Pent\u0430dbir",
  ]) {
    assert.throws(
      () => parseDisplayName(name),
      { code: "auth.name.invalid" },
      name
    )
  }
})

test("easy passwords are refused, and long phrases pass", () => {
  const personal = ["siti.aminah@example.com", "Siti Aminah"]
  for (const password of [
    "pendek",
    " ".repeat(12),
    "aaaaaaaaaaaa",
    "abababababab",
    "siti.aminah@example.com",
    "SitiAminah1",
    "aminah123456",
  ]) {
    assert.throws(
      () => parseNewPassword(password, personal),
      { code: "auth.password.weak" },
      password
    )
  }
  for (const password of ["payung biru di dapur", "siti suka minum kopi"]) {
    assert.equal(parseNewPassword(password, personal), password)
  }
})
