import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import { argon2id } from "@noble/hashes/argon2.js"

// OWASP's Argon2id setting: 19 MiB, two passes. In JavaScript because Workers
// have no Argon2 of their own, and refuse to compile WebAssembly at runtime.
const MEMORY_KIB = 19 * 1024
const PASSES = 2
const LANES = 1
const KEY_LENGTH = 32

const PREFIX = `$argon2id$v=19$m=${MEMORY_KIB},t=${PASSES},p=${LANES}$`

const derive = (
  password: string,
  salt: Uint8Array,
  m = MEMORY_KIB,
  t = PASSES,
  p = LANES
) => argon2id(password.normalize("NFKC"), salt, { m, t, p, dkLen: KEY_LENGTH })

const encode = (bytes: Uint8Array) =>
  Buffer.from(bytes).toString("base64").replaceAll("=", "")

/** Argon2's usual text form. The settings travel along, so they can change. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${PREFIX}${encode(salt)}$${encode(derive(password, salt))}`
}

export async function verifyPassword(password: string, encoded: string) {
  if (encoded.startsWith("scrypt$")) {
    // As slow as the rest, or it would show that this account exists.
    await verifyNothing(password)
    return verifyScrypt(password, encoded)
  }
  const [, , , settings, salt, key] = encoded.split("$")
  const [m, t, p] = settings.split(",").map((pair) => Number(pair.slice(2)))
  return timingSafeEqual(
    derive(password, Buffer.from(salt, "base64"), m, t, p),
    Buffer.from(key, "base64")
  )
}

/** Made with another method or weaker settings than today's. */
export const isOutdated = (encoded: string) => !encoded.startsWith(PREFIX)

/** Takes as long as a real check, so timing does not reveal who has an account. */
export async function verifyNothing(password: string) {
  derive(password, Buffer.alloc(16))
}

/** Hashes from before Argon2: `scrypt$N$r$p$salt$key`. Replaced at next login. */
function verifyScrypt(password: string, encoded: string) {
  const [, n, r, p, salt, key] = encoded.split("$")
  return timingSafeEqual(
    scryptSync(
      password.normalize("NFKC"),
      Buffer.from(salt, "base64"),
      KEY_LENGTH,
      { N: +n, r: +r, p: +p, maxmem: 64 * 1024 * 1024 }
    ),
    Buffer.from(key, "base64")
  )
}
