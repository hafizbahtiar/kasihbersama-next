/** The address people open, without a trailing slash. Links in emails use it. */
export function appUrl(env: Record<string, string | undefined> = process.env) {
  const url = env.APP_URL?.trim().replace(/\/+$/, "")
  if (url) {
    return url
  }
  if (env.NODE_ENV === "production") {
    throw new Error("Set APP_URL to the address people open.")
  }
  return "http://localhost:3000"
}

const LOCAL_HOST =
  /(^|\.)(localhost|test|local|invalid|example|example\.com)$|^[\d.]+$|^\[/

/** What would make a deployed site send emails that do not work. */
export function deployProblems(vars: Record<string, unknown>) {
  const url = String(vars.APP_URL ?? "")
  const from = String(vars.MAIL_FROM ?? "")
  const problems: string[] = []
  if (
    !URL.canParse(url) ||
    new URL(url).protocol !== "https:" ||
    LOCAL_HOST.test(new URL(url).hostname.replace(/\.$/, ""))
  ) {
    problems.push(`APP_URL must be the public https address, not "${url}".`)
  }
  if (!/@[^\s@>]+\.[^\s@>]+>?$/.test(from) || /@example\.com>?$/.test(from)) {
    problems.push(
      `MAIL_FROM must be an address you can send from, not "${from}".`
    )
  }
  return problems
}
