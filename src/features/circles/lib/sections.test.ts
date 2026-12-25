import assert from "node:assert/strict"
import { test } from "node:test"

import { pageOf, pagesFor, sectionsFor, tabsFor } from "./sections.ts"

const slugs = (sections: { slug: string }[]) => sections.map(({ slug }) => slug)

test("the sidebar lists four pages, the same for every role", () => {
  for (const role of ["owner", "admin", "caregiver", "viewer"] as const) {
    assert.deepEqual(slugs(pagesFor(role)), [
      "tasks",
      "vehicles",
      "members",
      "settings",
    ])
  }
})

test("a tab belongs to its page, and only a manager gets every tab", () => {
  assert.equal(pageOf("persons").slug, "members")
  assert.deepEqual(slugs(tabsFor("viewer", "tasks")), ["tasks", "payments"])
  assert.equal(pageOf("vehicles").slug, "vehicles")
  assert.deepEqual(slugs(tabsFor("owner", "persons")), [
    "members",
    "persons",
    "invitations",
  ])
  assert.deepEqual(slugs(tabsFor("viewer", "members")), ["members", "persons"])
  // One tab alone is not a choice.
  assert.deepEqual(tabsFor("viewer", "settings"), [])
  assert.deepEqual(tabsFor("owner", "vehicles"), [])
})

test("what a role cannot open stays closed as a tab", () => {
  assert.ok(!slugs(sectionsFor("caregiver")).includes("invitations"))
  assert.ok(!slugs(sectionsFor("viewer")).includes("history"))
})
