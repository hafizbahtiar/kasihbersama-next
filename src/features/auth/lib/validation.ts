import { AppError } from "../../../shared/lib/app-error.ts"
import { isPlainName, tidyName } from "../../../shared/lib/plain-name.ts"
import { MAX_AUTHENTICATOR_NAME } from "../types/second-step.ts"
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "../types/auth.ts"

// Anyone can call a server action with any value, so nothing here trusts the types.
// Cut far above every limit below, so a huge text is refused without the work.
const asText = (value: unknown) =>
  typeof value === "string" ? value.slice(0, 1000) : ""

// Plain addresses only. Mail services read "a<siti@example.com>" as Siti's, so
// one inbox could pass for many, each with its own limits.
const EMAIL =
  /^[^\s@<>()[\]\\,;:"\p{C}]+@[\p{L}\p{M}\p{N}-]+(\.[\p{L}\p{M}\p{N}-]+)+$/u

export function parseEmail(value: unknown) {
  const email = asText(value).trim().toLowerCase()
  if (email.length > 254 || !EMAIL.test(email)) {
    throw new AppError("auth.email.invalid", "Alamat e-mel tidak sah.")
  }
  return email
}

// Shown next to a person's name, these would pass for the people running this.
const RESERVED_WORDS = new Set([
  "admin",
  "administrator",
  "moderator",
  "pentadbir",
  "sokongan",
  "superadmin",
  "support",
])

export function parseDisplayName(value: unknown) {
  const name = tidyName(asText(value))
  if (!name || name.length > 120) {
    throw new AppError("auth.name.invalid", "Isi nama, tidak lebih 120 aksara.")
  }
  const words = name.toLowerCase().split(/[^\p{L}\p{M}]+/u)
  if (!isPlainName(name) || words.some((word) => RESERVED_WORDS.has(word))) {
    throw new AppError(
      "auth.name.invalid",
      "Nama ini tidak boleh digunakan. Isi nama anda sendiri, tanpa simbol khas."
    )
  }
  return name
}

/** Goes into emails too, so it must not pass for a message from this site. */
export function parseAuthenticatorName(value: unknown) {
  const name = tidyName(asText(value))
  if (!name || name.length > MAX_AUTHENTICATOR_NAME || !isPlainName(name)) {
    throw new AppError(
      "auth.second_step.name",
      `Isi nama peranti, tidak lebih ${MAX_AUTHENTICATOR_NAME} aksara, tanpa simbol khas.`
    )
  }
  return name
}

/** `personal` is what a guesser would try first: the email and the name. */
export function parseNewPassword(value: unknown, personal: string[]) {
  const password = asText(value)
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new AppError(
      "auth.password.weak",
      `Kata laluan mesti ${MIN_PASSWORD_LENGTH} hingga ${MAX_PASSWORD_LENGTH} aksara.`
    )
  }
  const lower = password.toLowerCase()
  const guessable = personal
    .flatMap((text) => [text, ...text.split(/[^\p{L}\p{N}]+/u)])
    .map((text) => text.toLowerCase())
    .filter((text) => text.length >= 3)
    .sort((a, b) => b.length - a.length)
  const rest = guessable.reduce(
    (left, text) => left.replaceAll(text, ""),
    lower
  )
  if (new Set(lower).size < 5 || (rest !== lower && rest.length < 8)) {
    throw easyPassword()
  }
  return password
}

export const easyPassword = () =>
  new AppError(
    "auth.password.weak",
    "Kata laluan ini mudah diteka. Cuba gabungkan beberapa perkataan yang tidak berkaitan dengan anda."
  )

/** An existing password: only bounded, so a long one cannot tie up the server. */
export const parsePassword = (value: unknown) =>
  asText(value).slice(0, MAX_PASSWORD_LENGTH + 1)

export const parseToken = (value: unknown) => asText(value).slice(0, 100)
