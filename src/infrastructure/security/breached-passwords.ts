import { createHash } from "node:crypto"

/**
 * Asks Have I Been Pwned whether a password has leaked before. Only the first
 * five characters of its hash are sent, which hundreds of passwords share.
 */
export class BreachedPasswords {
  async has(password: string) {
    const hash = createHash("sha1").update(password).digest("hex").toUpperCase()
    try {
      const response = await fetch(
        `https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`,
        {
          headers: { "Add-Padding": "true" },
          signal: AbortSignal.timeout(3_000),
        }
      )
      if (!response.ok) {
        throw new Error(`Pwned Passwords answered ${response.status}.`)
      }
      // Padding lines look real but have a count of 0.
      return (await response.text()).split(/\r?\n/).some((line) => {
        const [suffix, count] = line.split(":")
        return suffix === hash.slice(5) && Number(count) > 0
      })
    } catch (cause) {
      // Their outage must not stop people registering.
      console.error("Breached passwords:", cause)
      return false
    }
  }
}
