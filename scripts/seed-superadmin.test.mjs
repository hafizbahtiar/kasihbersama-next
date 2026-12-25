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

test("other programs see neither the email nor the password hash", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "seed-"))
  t.after(() => rmSync(folder, { recursive: true }))
  // Stands in for wrangler: keeps its arguments, and what the file held.
  writeFileSync(
    join(folder, "npx"),
    `#!/bin/sh
echo "$@" >> args
for last; do :; done
echo "$last" > file
cat "$last" >> sql
echo '[{"results":[{"user_id":"x"}]}]'
`,
    { mode: 0o755 }
  )
  const { status, stderr } = spawnSync(
    process.execPath,
    [
      resolve("scripts/seed-superadmin.mjs"),
      ...["--email", "a@example.com", "--name", "Along"],
    ],
    {
      cwd: folder,
      encoding: "utf8",
      env: { PATH: folder + delimiter + process.env.PATH },
    }
  )
  assert.equal(status, 0, stderr)
  assert.match(readFileSync(join(folder, "sql"), "utf8"), /a@example\.com/)
  assert.match(readFileSync(join(folder, "sql"), "utf8"), /argon2id/)
  assert.doesNotMatch(
    readFileSync(join(folder, "args"), "utf8"),
    /example|argon2/
  )
  assert.ok(!existsSync(readFileSync(join(folder, "file"), "utf8").trim()))
  assert.ok(existsSync(join(folder, "CREDENTIALS.md")))
})
