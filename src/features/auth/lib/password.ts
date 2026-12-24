import { randomBytes, scrypt, timingSafeEqual } from "node:crypto"

// OWASP's scrypt setting for 32 MiB: it leaves room in a Worker's 128 MiB.
const N = 2 ** 15
const R = 8
const P = 3
const KEY_LENGTH = 32

const derive = (
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number
) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_LENGTH,
      { N: n, r, p, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key))
    )
  )

/** `scrypt$N$r$p$salt$key`: the settings travel along, so they can change. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const key = await derive(password, salt, N, R, P)
  return [
    "scrypt",
    N,
    R,
    P,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$")
}

export async function verifyPassword(password: string, encoded: string) {
  const [, n, r, p, salt, key] = encoded.split("$")
  const expected = Buffer.from(key, "base64")
  const actual = await derive(password, Buffer.from(salt, "base64"), +n, +r, +p)
  return timingSafeEqual(actual, expected)
}

/** Takes as long as a real check, so timing does not reveal who has an account. */
export async function verifyNothing(password: string) {
  await derive(password, Buffer.alloc(16), N, R, P)
}
