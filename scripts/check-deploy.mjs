// Runs before `npm run deploy`, and stops it when emails would not work.
import { unstable_readConfig } from "wrangler"

import { deployProblems } from "../src/config/env.ts"

const { vars } = unstable_readConfig({ config: "wrangler.jsonc" })
const problems = deployProblems(vars)
if (problems.length) {
  console.error(
    `Not deployed. Fix "vars" in wrangler.jsonc:\n- ${problems.join("\n- ")}`
  )
  process.exit(1)
}
