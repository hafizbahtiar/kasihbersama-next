// Runs after every Cloudflare build. OpenNext copies `.env` into the code it
// uploads, but the live site reads only what is set on Cloudflare. This takes it
// out, then stops the deploy if a key is still anywhere in the build.
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { basename, join } from "node:path"
import { parseEnv } from "node:util"

const BUILD = ".open-next"
// Not secret, and may rightly appear in the code.
const PUBLIC = ["APP_URL", "MAIL_FROM", "MYINVOIS_API_URL"]

const copied = join(BUILD, "cloudflare/next-env.mjs")
if (!existsSync(copied)) {
  console.error(`Stopped: ${copied} is missing. Has OpenNext moved it?`)
  process.exit(1)
}
writeFileSync(
  copied,
  "export const production = {};\nexport const development = {};\nexport const test = {};\n"
)

const isEnv = (name) => /^\.(env|dev\.vars)(\.|$)/.test(name)
const secrets = readdirSync(".")
  .filter((name) => isEnv(name) && name !== ".env.example")
  .flatMap((name) => Object.entries(parseEnv(readFileSync(name, "utf8"))))
  .filter(([name, value]) => value && !PUBLIC.includes(name))

/** Also what a link leads to: it is uploaded as if it were there. */
function* filesIn(folder, seen = new Set()) {
  const real = realpathSync(folder)
  if (seen.has(real)) {
    return
  }
  seen.add(real)
  for (const name of readdirSync(folder)) {
    const path = join(folder, name)
    // Undefined for a link that leads nowhere.
    const target = statSync(path, { throwIfNoEntry: false })
    if (target?.isDirectory()) {
      yield* filesIn(path, seen)
    } else if (target?.isFile()) {
      yield path
    }
  }
}

const found = new Set()
for (const path of filesIn(BUILD)) {
  if (isEnv(basename(path))) {
    rmSync(path)
    continue
  }
  const content = readFileSync(path)
  for (const [name, value] of secrets) {
    if (content.includes(value)) {
      found.add(`${name} in ${path}`)
    }
  }
}
if (found.size) {
  console.error(`Stopped: the build holds keys.\n- ${[...found].join("\n- ")}`)
  process.exit(1)
}
console.log(`Build checked: none of ${secrets.length} keys is in it.`)
