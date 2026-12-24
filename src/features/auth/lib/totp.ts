import { createHmac, timingSafeEqual } from "node:crypto"

const STEP_MS = 30_000
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

/** Base32 without padding, which is how authenticator apps take a secret. */
export function toBase32(bytes: Uint8Array) {
  const bits = Array.from(bytes, (byte) =>
    byte.toString(2).padStart(8, "0")
  ).join("")
  return (bits.match(/.{1,5}/g) ?? [])
    .map((five) => ALPHABET[parseInt(five.padEnd(5, "0"), 2)])
    .join("")
}

/** RFC 6238 with SHA-1, 6 digits and 30 seconds: what every app supports. */
export function codeAt(secret: Uint8Array, step: number) {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const mac = createHmac("sha1", secret).update(counter).digest()
  const offset = mac[mac.length - 1] & 15
  const number = (mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000
  return String(number).padStart(6, "0")
}

export const stepAt = (time: number) => Math.floor(time / STEP_MS)

/** The step this code belongs to. One step either way, for clocks a bit off. */
export function matchStep(secret: Uint8Array, code: string, time: number) {
  const now = stepAt(time)
  return [now, now - 1, now + 1].find((step) =>
    timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))
  )
}
