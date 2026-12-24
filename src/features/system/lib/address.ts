import { AppError } from "../../../shared/lib/app-error.ts"
import type { Address, PostcodeInput } from "../types/system.ts"

/** As data.gov.my writes them. */
export const STATES = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
  "W.P. Kuala Lumpur",
  "W.P. Labuan",
  "W.P. Putrajaya",
]

export const isPostcode = (text: string) => /^\d{5}$/.test(text)

/** One line, without invisible or direction-changing characters. */
export const cleanText = (value: unknown) =>
  typeof value === "string"
    ? value
        .normalize("NFKC")
        .replace(/[\s\p{C}]+/gu, " ")
        .trim()
    : ""

export function parsePlace(raw: unknown): PostcodeInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  const postcode = cleanText(fields.postcode)
  if (!isPostcode(postcode)) {
    throw new AppError("address.postcode.invalid", "Isi poskod dengan 5 angka.")
  }
  const city = cleanText(fields.city)
  if (!/\p{L}/u.test(city) || city.length > 60) {
    throw new AppError(
      "address.city.invalid",
      "Isi nama bandar, tidak lebih 60 aksara."
    )
  }
  const state = STATES.find((item) => item === fields.state)
  if (!state) {
    throw new AppError("address.state.invalid", "Pilih negeri.")
  }
  return { postcode, city, state }
}

/** All of it, or null when every field is empty. */
export function parseAddress(raw: unknown): Address | null {
  const fields = (raw ?? {}) as Record<string, unknown>
  const line = cleanText(fields.line)
  if (![line, fields.postcode, fields.city, fields.state].some(Boolean)) {
    return null
  }
  if (!line || line.length > 200) {
    throw new AppError(
      "address.line.invalid",
      "Isi nombor rumah dan jalan, tidak lebih 200 aksara."
    )
  }
  return { line, ...parsePlace(raw) }
}
