import { createHash, randomBytes } from "node:crypto"

export const newToken = () => randomBytes(32).toString("base64url")

/** Tokens are 256 random bits, so a plain hash is enough to store them. */
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex")
