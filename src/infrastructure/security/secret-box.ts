import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const IV_LENGTH = 12
const TAG_LENGTH = 16

/** AES-256-GCM, for secrets the app must be able to read back. */
export class SecretBox {
  private readonly key: Buffer

  constructor(key: Buffer) {
    if (key.length !== 32) {
      throw new Error("The data key must be 32 bytes.")
    }
    this.key = key
  }

  /** `context` says whose it is: opening it with another one fails. */
  seal(text: string, context: string) {
    const iv = randomBytes(IV_LENGTH)
    const cipher = createCipheriv("aes-256-gcm", this.key, iv)
    cipher.setAAD(Buffer.from(context))
    return Buffer.concat([
      iv,
      cipher.update(text, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64")
  }

  /** Throws when it was changed, or sealed with another key or context. */
  open(sealed: string, context: string) {
    const bytes = Buffer.from(sealed, "base64")
    if (bytes.length < IV_LENGTH + TAG_LENGTH) {
      throw new Error("Not a sealed value.")
    }
    const decipher = createDecipheriv(
      "aes-256-gcm",
      this.key,
      bytes.subarray(0, IV_LENGTH),
      { authTagLength: TAG_LENGTH }
    )
    decipher.setAAD(Buffer.from(context))
    decipher.setAuthTag(bytes.subarray(-TAG_LENGTH))
    return Buffer.concat([
      decipher.update(bytes.subarray(IV_LENGTH, -TAG_LENGTH)),
      decipher.final(),
    ]).toString("utf8")
  }
}
