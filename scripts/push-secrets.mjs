// npm run secrets:push:remote
// Sends the keys in `.env` to the live site. Only those named here: `.env` also
// holds the local APP_URL. An empty one is skipped, so it never clears a live one.
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { parseEnv } from "node:util"

// Not DATA_KEY: replacing it locks out everyone with an authenticator app.
const NAMES = [
  "RESEND_API_KEY",
  "COMMANDCODE_API_KEY",
  "MYINVOIS_CLIENT_ID",
  "MYINVOIS_CLIENT_SECRET",
]

const env = parseEnv(readFileSync(".env", "utf8"))
const filled = NAMES.filter((name) => env[name])
console.log("Secrets: LIVE (remote)")
console.log(`Sending: ${filled.join(", ") || "none"}`)
console.log(
  `Empty in .env, not sent: ${NAMES.filter((name) => !env[name]).join(", ") || "none"}`
)
if (!filled.length) {
  process.exit(1)
}
const { status } = spawnSync("npx", ["wrangler", "secret", "bulk"], {
  // Not as arguments, which other programs on this computer can read.
  input: JSON.stringify(Object.fromEntries(filled.map((n) => [n, env[n]]))),
  stdio: ["pipe", "inherit", "inherit"],
})
process.exit(status ?? 1)
