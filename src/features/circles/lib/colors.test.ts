import assert from "node:assert/strict"
import test from "node:test"

import type { CircleColor } from "../types/circle.ts"
import { colorsOf } from "./colors.ts"

const circle = (id: string, color: CircleColor | null = null) => ({ id, color })

test("a circle without a colour gets one nobody else has", () => {
  const colors = colorsOf([circle("a"), circle("b", "teal"), circle("c")])
  assert.equal(colors.b, "teal")
  assert.equal(new Set(Object.values(colors)).size, 3)

  const many = colorsOf(Array.from({ length: 20 }, (_, i) => circle(`${i}`)))
  assert.ok(Object.values(many).every(Boolean))
})

test("picking or dragging one circle leaves the others as they were", () => {
  const before = colorsOf([circle("a"), circle("b"), circle("c")])
  assert.deepEqual(colorsOf([circle("c"), circle("a"), circle("b")]), before)
  assert.deepEqual(colorsOf([circle("a", "pink"), circle("b"), circle("c")]), {
    ...before,
    a: "pink",
  })
  // Unless it was theirs: then they move to a free one.
  const taken = colorsOf([circle("a", before.b), circle("b"), circle("c")])
  assert.equal(taken.c, before.c)
  assert.equal(new Set(Object.values(taken)).size, 3)
})
