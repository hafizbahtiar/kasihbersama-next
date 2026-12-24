// npm run db:seed:superadmin[:remote] -- --email <email> --name <name>
// Safe to run again: it never replaces a password that is already set.
// Locally it makes a password and writes it to CREDENTIALS.md, which Git
// ignores. With :remote it sets none: the owner picks one through "Lupa kata
// laluan", which also proves the inbox is theirs.
import { spawnSync } from "node:child_process"
import { randomBytes, randomUUID } from "node:crypto"
import { chmodSync, writeFileSync } from "node:fs"
import { parseArgs } from "node:util"

import { hashPassword } from "../src/features/auth/lib/password.ts"

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    remote: { type: "boolean", default: false },
  },
})
const email = values.email?.trim().toLowerCase()
const name = values.name?.trim()
if (!email?.includes("@") || !name) {
  console.error(
    `Usage: npm run db:seed:superadmin${values.remote ? ":remote" : ""} -- --email <email> --name <name>`
  )
  process.exit(1)
}

console.log(`Database: ${values.remote ? "LIVE (remote)" : "local"}`)

const quote = (text) => `'${text.replaceAll("'", "''")}'`

function execute(sql) {
  const { status, stdout } = spawnSync(
    "npx",
    [
      "wrangler",
      "d1",
      "execute",
      "DB",
      values.remote ? "--remote" : "--local",
      "--json",
      "--command",
      sql,
    ],
    { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] }
  )
  if (status !== 0) {
    console.error(stdout)
    process.exit(status ?? 1)
  }
  try {
    return JSON.parse(stdout).at(-1).results
  } catch {
    console.error(`Wrangler answered something else than JSON:\n${stdout}`)
    console.error("It is safe to run this again.")
    process.exit(1)
  }
}

execute(`INSERT INTO users (id, email, display_name, platform_role, created_at)
VALUES (${quote(randomUUID())}, ${quote(email)}, ${quote(name)}, 'super_admin', ${Date.now()})
ON CONFLICT (email) DO UPDATE SET platform_role = 'super_admin'`)

if (values.remote) {
  console.log(
    'Super admin ready. Choose a password through "Lupa kata laluan".'
  )
  process.exit()
}

const password = randomBytes(18).toString("base64url")
const [added] = execute(`UPDATE users SET email_verified_at = ${Date.now()}
WHERE email = ${quote(email)} AND email_verified_at IS NULL;
INSERT INTO user_credentials (user_id, password_hash)
SELECT id, ${quote(await hashPassword(password))} FROM users WHERE email = ${quote(email)}
ON CONFLICT (user_id) DO NOTHING RETURNING user_id`)

if (!added) {
  console.log("Super admin ready. The password already set was kept.")
  process.exit()
}

writeFileSync(
  "CREDENTIALS.md",
  `# Super admin (local database only)

Written by \`npm run db:seed:superadmin\`. Git ignores this file: do not commit or share it.

| Field    | Value |
| -------- | ----- |
| Page     | \`/login\` |
| Email    | \`${email}\` |
| Password | \`${password}\` |

The first login shows a QR code for an authenticator app and 10 backup codes. Keep those
codes somewhere other than your phone. Every later login asks for a code from the app.

If you change the password in the app, this file is out of date.
`,
  { mode: 0o600 }
)
// `mode` counts only for a new file.
chmodSync("CREDENTIALS.md", 0o600)
console.log("Super admin ready. The login details are in CREDENTIALS.md.")
