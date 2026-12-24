import assert from "node:assert/strict"
import { test } from "node:test"

import { networkOf } from "./network.ts"

test("addresses one household can switch between count as one", () => {
  const home = networkOf("2001:db8:1:ab00::1")
  assert.equal(home, "2001:db8:1:ab00::/56")
  assert.equal(networkOf("2001:0db8:0001:abff:1:2:3:4"), home)
  assert.notEqual(networkOf("2001:db8:1:ac00::1"), home)
  assert.equal(networkOf("2001:db8::1"), "2001:db8:0:0::/56")
  assert.equal(networkOf("::1"), "0:0:0:0::/56")
})

test("IPv4 addresses stay apart", () => {
  assert.equal(networkOf("203.0.113.1"), "203.0.113.1")
  assert.equal(networkOf("::ffff:203.0.113.1"), "203.0.113.1")
  assert.equal(networkOf("::ffff:cb00:7101"), "203.0.113.1")
  // Someone else's IPv6 address that merely ends like it.
  assert.equal(networkOf("2001:db8::203.0.113.1"), "2001:db8:0:0::/56")
  assert.equal(networkOf("unknown"), "unknown")
})
