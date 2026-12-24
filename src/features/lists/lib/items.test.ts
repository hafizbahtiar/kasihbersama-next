import assert from "node:assert/strict"
import { test } from "node:test"

import {
  amountOf,
  costOf,
  isSameName,
  parsePrice,
  readItems,
  totalOf,
} from "./items.ts"

const read = (text: string) =>
  readItems(text, true).map(({ name, amount }) =>
    amount ? [name, amount.quantity, amount.unit] : name
  )

test("what someone types becomes names and amounts", () => {
  assert.deepEqual(read("Kicap 2 botol, Garam,Lada ,"), [
    ["Kicap", 2, "botol"],
    "Garam",
    "Lada",
  ])
  assert.deepEqual(read("Susu 1,5 KG, 2kg gula, 3x roti, Telur x30, Epal 4x"), [
    ["Susu", 1.5, "kg"],
    ["gula", 2, "kg"],
    ["roti", 3, null],
    ["Telur", 30, null],
    ["Epal", 4, null],
  ])
  // Numbers that belong to the name.
  for (const name of ["Milo 3 in 1", "7 Up", "Kicap 500 ml", "Kertas A4"]) {
    assert.deepEqual(read(name), [name])
  }
  assert.deepEqual(read("Gula 0 kg"), ["Gula 0 kg"])
  assert.deepEqual(read(" , "), [])
  // A checklist has no amounts.
  assert.deepEqual(readItems("Basuh 2 beg", false), [
    { name: "Basuh 2 beg", amount: null },
  ])
})

test("prices and totals are exact to the sen", () => {
  assert.equal(parsePrice("12.50"), 1250)
  assert.equal(parsePrice("RM 12,5"), 1250)
  assert.equal(parsePrice("0.29"), 29)
  assert.equal(parsePrice(" "), null)
  for (const wrong of ["abc", "-1", "1.234", "1e3"]) {
    assert.equal(parsePrice(wrong), undefined)
  }
  assert.equal(costOf({ quantity: 1.5, priceSen: 333 }), 500)
  assert.equal(costOf({ quantity: 2, priceSen: null }), null)
  assert.equal(
    totalOf([
      { quantity: 3, priceSen: 10 },
      { quantity: 0.335, priceSen: 1000 },
      { quantity: 9, priceSen: null },
    ]),
    365
  )
  assert.equal(amountOf({ quantity: 1, unit: null }), null)
  assert.equal(amountOf({ quantity: 1.5, unit: "kg" }), "1.5 kg")
  assert.equal(amountOf({ quantity: 3, unit: null }), "3×")
})

test("the same thing, however it is typed", () => {
  assert.ok(isSameName("Telur", " telur "))
  assert.ok(!isSameName("Telur", "Telur masin"))
})
