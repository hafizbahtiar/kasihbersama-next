import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListedTask } from "../types/task.ts"
import {
  monthAfter,
  monthBefore,
  monthToShow,
  totalSen,
  unpaidBy,
  totalsByCategory,
} from "./payments.ts"

test("months cross the year, and never go past this one", () => {
  assert.equal(monthBefore("2027-01"), "2026-12")
  assert.equal(monthAfter("2026-12"), "2027-01")
  assert.equal(monthAfter("2026-02"), "2026-03")
  const today = "2026-12-25"
  assert.equal(monthToShow("2026-11", today), "2026-11")
  for (const wrong of ["2027-01", "2026-13", "x", undefined, ["2026-01"]]) {
    assert.equal(monthToShow(wrong, today), "2026-12")
  }
})

test("still to pay: bills due by the end of the month, late ones too", () => {
  const bill = (dueOn: string, change: Partial<ListedTask> = {}) =>
    ({
      dueOn,
      isBill: true,
      status: "late",
      amountSen: 100,
      ...change,
    }) as ListedTask
  const unpaid = unpaidBy(
    [
      bill("2026-11-30"),
      bill("2026-12-31", { amountSen: null }),
      bill("2027-01-01"),
      bill("2026-12-01", { status: "done" }),
      bill("2026-12-01", { isBill: false }),
    ],
    "2026-12"
  )
  assert.deepEqual(
    unpaid.map(({ dueOn }) => dueOn),
    ["2026-11-30", "2026-12-31"]
  )
  assert.equal(totalSen(unpaid), 100)
})

test("types are added up, the most spent first", () => {
  assert.deepEqual(
    totalsByCategory([
      { category: "water", amountSen: 1_000 },
      { category: "groceries", amountSen: 900 },
      { category: "groceries", amountSen: 200 },
    ]),
    [
      ["groceries", 1_100],
      ["water", 1_000],
    ]
  )
})
