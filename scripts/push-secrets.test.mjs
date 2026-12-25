import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join, resolve } from "node:path"
import { test } from "node:test"

test("sends only the named keys that are filled in, and never shows them", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "secrets-"))
  t.after(() => rmSync(folder, { recursive: true }))
  // Stands in for wrangler, so nothing leaves this computer.
  writeFileSync(
    join(folder, "npx"),
    '#!/bin/sh\necho "$@" > args\ncat > sent\n',
    {
      mode: 0o755,
    }
  )
  const push = (env) => {
    writeFileSync(join(folder, ".env"), env)
    return spawnSync(process.execPath, [resolve("scripts/push-secrets.mjs")], {
      cwd: folder,
      encoding: "utf8",
      env: { PATH: folder + delimiter + process.env.PATH },
    })
  }

  assert.equal(
    push("APP_URL=http://localhost:3000\nRESEND_API_KEY=\n").status,
    1
  )
  assert.ok(!existsSync(join(folder, "sent")))

  const { status, stdout } = push(
    "APP_URL=http://localhost:3000\nDATA_KEY=never\nRESEND_API_KEY=\nCOMMANDCODE_API_KEY=hidden-1\nMYINVOIS_CLIENT_ID='hidden-2'\n"
  )
  assert.equal(status, 0)
  assert.equal(
    readFileSync(join(folder, "args"), "utf8"),
    "wrangler secret bulk\n"
  )
  assert.deepEqual(JSON.parse(readFileSync(join(folder, "sent"), "utf8")), {
    COMMANDCODE_API_KEY: "hidden-1",
    MYINVOIS_CLIENT_ID: "hidden-2",
  })
  assert.doesNotMatch(stdout, /hidden|never/)

  // Keys of LHDN's sandbox mean nothing to the live site.
  push(
    "COMMANDCODE_API_KEY=a\nMYINVOIS_CLIENT_ID=b\nMYINVOIS_API_URL=https://preprod-api.myinvois.hasil.gov.my\n"
  )
  assert.deepEqual(JSON.parse(readFileSync(join(folder, "sent"), "utf8")), {
    COMMANDCODE_API_KEY: "a",
  })
})
